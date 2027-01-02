import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createHash, generateKeyPairSync, sign, type KeyObject } from 'crypto';
import { StrKey, nativeToScVal, rpc, SorobanDataBuilder } from '@stellar/stellar-sdk';
import { fakeSupabase, type FakeDb } from '../_lib/testing/fakeSupabase';
import { readSession } from '../_lib/session';
import { relayConfig } from '../_lib/relay/config';
import { originAllowed } from '../_lib/kyc/verifyPasskey';

// Sign-in for passkey wallets, from the nonce request to the session cookie, with real
// P-256 signatures. Only the network and the database are stand-ins.

let fake: FakeDb;
vi.mock('../_lib/db', () => ({ db: () => fake }));
const requestNonce = (await import('../_kyc/request-nonce')).handler;
const { handler: verifyWallet, VERIFY_FAIL_LIMIT_PER_ADDRESS_IP } = await import('../_kyc/verify-wallet');
const linkWallet = (await import('../_kyc/link-wallet')).handler;

const WALLET = StrKey.encodeContract(Buffer.alloc(32, 31));
const LIVE = 'https://www.getpacta.app';
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest();
const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');

interface Device {
  id: Buffer;
  key: KeyObject;
  publicKey: Buffer;
}
function device(n: number): Device {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  return { id: Buffer.alloc(20, n), key: privateKey, publicKey: publicKey.export({ type: 'spki', format: 'der' }).subarray(-65) };
}
let phone: Device;
let signers: Device[]; // what the network says
let code: string;

interface Tamper {
  challenge?: string;
  origin?: string;
  rpId?: string;
  flags?: number;
  type?: string;
  crossOrigin?: boolean;
}
function assertion(d: Device, challenge: string, t: Tamper = {}) {
  const clientData = Buffer.from(
    JSON.stringify({ type: t.type ?? 'webauthn.get', challenge: b64(t.challenge ?? challenge), origin: t.origin ?? LIVE, crossOrigin: t.crossOrigin ?? false }),
  );
  const authData = Buffer.concat([sha(t.rpId ?? 'getpacta.app'), Buffer.from([t.flags ?? 0x1d, 0, 0, 0, 0])]);
  const signature = sign('sha256', Buffer.concat([authData, sha(clientData)]), { key: d.key, dsaEncoding: 'ieee-p1363' });
  return { credentialId: b64(d.id), authenticatorData: b64(authData), clientDataJSON: b64(clientData), signature: b64(signature) };
}

const post = (handler: (r: Request) => Promise<Response>, body: unknown, cookie?: string) =>
  handler(
    new Request('https://pacta.test/api', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.5', ...(cookie ? { cookie } : {}) },
      body: JSON.stringify(body),
    }),
  );
const nonceFor = async (address = WALLET) => (await (await post(requestNonce, { address })).json()) as { nonce: string; challenge: string };
async function attempt(t: Tamper = {}, d = phone) {
  const { nonce, challenge } = await nonceFor();
  return post(verifyWallet, { address: WALLET, nonce, passkey: assertion(d, challenge, t) });
}
const lastReason = () => (fake.tables.kyc_event.filter((e) => e.event_type === 'wallet_verify_failed').at(-1)?.detail as { reason?: string })?.reason;

beforeEach(() => {
  process.env.KYC_HASH_SECRET = 'test-hash-secret';
  process.env.SESSION_JWT_SECRET = 'test-session-secret-test-session-secret';
  process.env.VERCEL_ENV = 'production';
  fake = fakeSupabase();
  phone = device(1);
  signers = [phone];
  code = relayConfig().walletWasmHash;
  vi.spyOn(rpc.Server.prototype, 'getLedgerEntries').mockImplementation(async () => ({
    latestLedger: 1,
    entries: code ? [{ val: { type: 'contractData', contractData: { val: { type: 'scvContractInstance', instance: { executable: { type: 'contractExecutableWasm', wasmHash: { value: Buffer.from(code, 'hex') } } } } } } }] : [],
  }) as never);
  vi.spyOn(rpc.Server.prototype, 'simulateTransaction').mockImplementation(async () => rpc.parseRawSimulation({
    id: '1', latestLedger: 1, minResourceFee: '1', transactionData: new SorobanDataBuilder().build().toXdr('base64'),
    results: [{ auth: [], xdr: nativeToScVal(signers.map((s) => ({ credential_id: s.id, public_key: s.publicKey }))).toXdr('base64') }],
  } as never) as never);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  delete process.env.VERCEL_ENV;
  vi.restoreAllMocks();
});

describe('a passkey wallet signs in', () => {
  it('with one of its passkeys, and gets the same session as any wallet', async () => {
    fake.tables.kyc_profile = [{ wallet_address: WALLET, status: 'unverified' }]; // the column's default
    const res = await attempt();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ address: WALLET, kycStatus: 'unverified' });
    const cookie = res.headers.get('set-cookie')!;
    expect(cookie).toContain('HttpOnly; Secure; SameSite=Strict');
    expect(readSession(new Request('https://x', { headers: { cookie: cookie.split(';')[0] } }))).toBe(WALLET);
  });
  it('with a backup passkey', async () => {
    const backup = device(2);
    signers = [phone, backup];
    expect((await attempt({}, backup)).status).toBe(200);
  });
});

describe('it is refused', () => {
  it('for a challenge the server did not issue', async () => {
    expect((await attempt({ challenge: 'PACTA wants something else' })).status).toBe(401);
    expect(lastReason()).toBe('wrong_challenge');
  });

  it('when a nonce is used again', async () => {
    const { nonce, challenge } = await nonceFor();
    const body = { address: WALLET, nonce, passkey: assertion(phone, challenge) };
    expect((await post(verifyWallet, body)).status).toBe(200);
    const again = await post(verifyWallet, body);
    expect([again.status, await again.json()]).toEqual([401, { error: 'invalid_nonce' }]);
  });

  it('when the nonce has expired', async () => {
    const { nonce, challenge } = await nonceFor();
    fake.tables.kyc_challenge[0].expires_at = new Date(Date.now() - 1000).toISOString();
    expect((await post(verifyWallet, { address: WALLET, nonce, passkey: assertion(phone, challenge) })).status).toBe(401);
  });

  it("with another wallet's nonce", async () => {
    const { nonce, challenge } = await nonceFor(StrKey.encodeContract(Buffer.alloc(32, 32)));
    expect((await post(verifyWallet, { address: WALLET, nonce, passkey: assertion(phone, challenge) })).status).toBe(401);
  });

  it('from another site, or inside a frame', async () => {
    for (const t of [{ origin: 'https://getpacta.app.evil.example' }, { origin: 'http://localhost:5173' }, { crossOrigin: true }]) {
      expect((await attempt(t)).status).toBe(401);
      expect(lastReason()).toBe('wrong_origin');
    }
    expect((await attempt({ rpId: 'evil.example' })).status).toBe(401);
    expect(lastReason()).toBe('wrong_site');
  });

  it('when the passkey is not a signer of this wallet, such as a removed one', async () => {
    signers = [device(3)];
    expect((await attempt()).status).toBe(401);
    expect(lastReason()).toBe('not_a_signer');
  });

  it("when someone uses the wallet's credential id with their own key", async () => {
    expect((await attempt({}, { ...device(4), id: phone.id })).status).toBe(401);
    expect(lastReason()).toBe('bad_signature');
  });

  it('without a fingerprint, face or PIN check', async () => {
    expect((await attempt({ flags: 0x01 })).status).toBe(401);
    expect(lastReason()).toBe('not_verified_by_user');
  });

  it('for a passkey registration, not a signature', async () => {
    await attempt({ type: 'webauthn.create' });
    expect(lastReason()).toBe('wrong_type');
  });

  it('for a contract that is not a PACTA wallet, whatever signers it claims', async () => {
    for (const c of ['ab'.repeat(32), '']) {
      code = c;
      expect((await attempt()).status).toBe(401);
      expect(lastReason()).toBe('not_a_pacta_wallet');
    }
  });

  it('without a proof, or with the wrong kind', async () => {
    const { nonce, challenge } = await nonceFor();
    const ok = assertion(phone, challenge);
    for (const body of [{}, { signedMessage: 'x' }, { passkey: { ...ok, signature: 5 } }, { passkey: { ...ok, clientDataJSON: 'a b' } }, { passkey: { ...ok, clientDataJSON: 'A'.repeat(5000) } }]) {
      expect((await post(verifyWallet, { address: WALLET, nonce, ...body })).status).toBe(400);
    }
  });

  it('after too many failures', async () => {
    fake.tables.kyc_event = [];
    for (let i = 0; i < VERIFY_FAIL_LIMIT_PER_ADDRESS_IP; i++) {
      if (i % 4 === 0) fake.tables.kyc_challenge = []; // stay under the separate nonce limit
      expect((await attempt({ flags: 0x01 })).status).toBe(401);
    }
    fake.tables.kyc_challenge = [];
    expect((await attempt()).status).toBe(429);
  });
});

describe('where the signature may come from', () => {
  it('only the live site in production', () => {
    const env = { VERCEL_ENV: 'production', VERCEL_URL: 'pacta-x.vercel.app' };
    expect([LIVE, 'https://getpacta.app'].every((o) => originAllowed(o, env))).toBe(true);
    expect(['https://pacta-x.vercel.app', 'http://localhost:5173', 'http://getpacta.app'].some((o) => originAllowed(o, env))).toBe(false);
  });
  it("only the preview's own address on a preview", () => {
    const env = { VERCEL_ENV: 'preview', VERCEL_URL: 'pacta-x.vercel.app', VERCEL_BRANCH_URL: 'pacta-git-y.vercel.app' };
    expect(['https://pacta-x.vercel.app', 'https://pacta-git-y.vercel.app'].every((o) => originAllowed(o, env))).toBe(true);
    expect([LIVE, 'https://other.vercel.app', 'http://localhost:5173'].some((o) => originAllowed(o, env))).toBe(false);
  });
  it('only localhost in development', () => {
    expect(originAllowed('http://localhost:5173', {})).toBe(true);
    expect([LIVE, 'http://localhost.evil.example', 'http://localhost:5173.evil.example'].some((o) => originAllowed(o, {}))).toBe(false);
  });
});

it('a verification from another wallet does not carry over to a passkey wallet', async () => {
  const { issueSessionToken } = await import('../_lib/session');
  process.env.VERCEL_ENV = 'preview';
  const res = await post(linkWallet, { address: WALLET, nonce: 'n', signedMessage: 's' }, `pacta_sess=${issueSessionToken('G' + 'A'.repeat(55))}`);
  expect([res.status, await res.json()]).toEqual([400, { error: 'invalid_address' }]);
});
