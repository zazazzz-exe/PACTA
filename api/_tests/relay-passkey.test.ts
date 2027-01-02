import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Account, Address, FeeBumpTransaction, Keypair, SorobanDataBuilder, StrKey, nativeToScVal, rpc, xdr, type Transaction } from '@stellar/stellar-sdk';
import { fakeSupabase, type FakeDb } from '../_lib/testing/fakeSupabase';
import { ESCROW_FUNCTIONS, relayConfig } from '../_lib/relay/config';
import { channelKeypairs } from '../_lib/relay/channels';
import { checkPasskeyCall } from '../_lib/relay/policy';

let fake: FakeDb;
vi.mock('../_lib/db', () => ({ db: () => fake }));
const submitted: FeeBumpTransaction[] = [];
let outcomes: Record<string, unknown>[] = [];
vi.mock('../_lib/relay/submit', () => ({
  submitAndWait: async (_s: unknown, tx: FeeBumpTransaction) => {
    submitted.push(tx);
    return outcomes.shift() ?? { status: 'success', hash: 'h1', feeCharged: 260_000, returnValue: 'AAAAAQ==' };
  },
}));
const { handler } = await import('../relay');

const SPONSOR = Keypair.fromRawEd25519Seed(Buffer.alloc(32, 60));
const CHANNELS = channelKeypairs(SPONSOR).map((k) => k.publicKey());
const WALLET = StrKey.encodeContract(Buffer.alloc(32, 21));
const OTHER = StrKey.encodeContract(Buffer.alloc(32, 22));
const USER = Keypair.fromRawEd25519Seed(Buffer.alloc(32, 61)).publicKey();
process.env.RELAYER_SECRET_KEY = SPONSOR.secret();
const cfg = relayConfig();

const args = (contract: string, fn: string, values: xdr.ScVal[] = []) =>
  new xdr.InvokeContractArgs({ contractAddress: new Address(contract).toScAddress(), functionName: fn, args: values } as never);
const invocation = (a: xdr.InvokeContractArgs, subs: xdr.SorobanAuthorizedInvocation[] = []) =>
  new xdr.SorobanAuthorizedInvocation({
    function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(a),
    subInvocations: subs,
  });
const SIGNED = xdr.ScVal.scvMap([]);
const credentials = (address = WALLET, signature: xdr.ScVal = SIGNED) =>
  new xdr.SorobanAddressCredentials({ address: new Address(address).toScAddress(), nonce: 5n, signatureExpirationLedger: 100, signature });

interface Shape {
  subs?: xdr.SorobanAuthorizedInvocation[];
  signs?: xdr.InvokeContractArgs; // what the passkey signed, when not the call itself
  creds?: xdr.SorobanCredentials;
}
function body(call: xdr.InvokeContractArgs, s: Shape = {}) {
  return {
    func: xdr.HostFunction.hostFunctionTypeInvokeContract(call).toXdr('base64'),
    auth: new xdr.SorobanAuthorizationEntry({
      credentials: s.creds ?? xdr.SorobanCredentials.sorobanCredentialsAddressV2(credentials()),
      rootInvocation: invocation(s.signs ?? call, s.subs),
    }).toXdr('base64'),
  };
}
const check = (call: xdr.InvokeContractArgs, s?: Shape) => {
  const b = body(call, s);
  const r = checkPasskeyCall(b.func, b.auth, cfg);
  return r.ok === true ? 'ok' : r.reason;
};
const amount = (n: bigint) => nativeToScVal(n, { type: 'i128' });
const transfer = (sac: string, n = 1n) =>
  args(sac, 'transfer', [new Address(WALLET).toScVal(), new Address(USER).toScVal(), amount(n)]);

describe('what a passkey wallet may have paid for', () => {
  it('every escrow action, with the token transfer it authorizes', () => {
    for (const fn of ESCROW_FUNCTIONS) expect(check(args(cfg.escrowId, fn)), fn).toBe('ok');
    expect(check(args(cfg.escrowId, 'deposit_capital'), { subs: [invocation(transfer(cfg.usdcSac))] })).toBe('ok');
  });
  it('USDC and XLM transfers, and its own passkeys', () => {
    expect(check(transfer(cfg.usdcSac))).toBe('ok');
    expect(check(transfer(cfg.xlmSac))).toBe('ok');
    expect(check(args(WALLET, 'add_signer'))).toBe('ok');
    expect(check(args(WALLET, 'remove_signer'))).toBe('ok');
  });
  it('accepts both address credential formats', () => {
    expect(check(transfer(cfg.usdcSac), { creds: xdr.SorobanCredentials.sorobanCredentialsAddress(credentials()) })).toBe('ok');
  });
});

describe('what it refuses', () => {
  it('a signature for another call, or for other arguments', () => {
    expect(check(transfer(cfg.usdcSac, 2n), { signs: transfer(cfg.usdcSac, 1n) })).toBe('auth_for_another_call');
    expect(check(args(cfg.escrowId, 'cancel'), { signs: args(cfg.escrowId, 'complete') })).toBe('auth_for_another_call');
  });
  it("the relayer's own signature as the authorization", () => {
    expect(check(transfer(cfg.usdcSac), { creds: xdr.SorobanCredentials.sorobanCredentialsSourceAccount() })).toBe('credentials_not_allowed');
  });
  it('a normal account, or an unsigned entry', () => {
    const creds = (c: xdr.SorobanAddressCredentials) => ({ creds: xdr.SorobanCredentials.sorobanCredentialsAddressV2(c) });
    expect(check(transfer(cfg.usdcSac), creds(credentials(USER)))).toBe('not_a_contract_wallet');
    expect(check(transfer(cfg.usdcSac), creds(credentials(WALLET, xdr.ScVal.scvVoid())))).toBe('not_signed');
  });
  it('other contracts and functions, also hidden below an allowed call', () => {
    expect(check(args(OTHER, 'transfer'))).toBe('call_not_allowed');
    expect(check(args(OTHER, 'add_signer'))).toBe('call_not_allowed'); // another wallet's passkeys
    expect(check(args(cfg.usdcSac, 'approve'))).toBe('call_not_allowed');
    expect(check(args(WALLET, '__check_auth'))).toBe('call_not_allowed');
    expect(check(args(cfg.escrowId, 'cancel'), { subs: [invocation(args(OTHER, 'drain'))] })).toBe('auth_call_not_allowed');
    expect(check(args(WALLET, 'add_signer'), { subs: [invocation(transfer(cfg.usdcSac))] })).toBe('auth_call_not_allowed');
  });
  it('contract deployment and junk', () => {
    const b = body(transfer(cfg.usdcSac));
    expect(checkPasskeyCall('AAAA', b.auth, cfg)).toEqual({ ok: false, reason: 'bad_xdr' });
    expect(checkPasskeyCall(xdr.HostFunction.hostFunctionTypeUploadContractWasm(Buffer.alloc(4)).toXdr('base64'), b.auth, cfg)).toEqual({ ok: false, reason: 'host_function_not_allowed' });
  });
});

describe('POST submit-auth', () => {
  let code: string;
  let simError: string | null;
  const post = (b: unknown) =>
    handler(new Request('https://pacta.test/api/relay?action=submit-auth', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.9' }, body: JSON.stringify(b) }));

  beforeEach(() => {
    process.env.RELAYER_SECRET_KEY = SPONSOR.secret();
    process.env.KYC_HASH_SECRET = 'test-hash-secret';
    fake = fakeSupabase({ autoId: ['relay_tx'] });
    submitted.length = 0;
    outcomes = [];
    code = cfg.walletWasmHash;
    simError = null;
    vi.spyOn(rpc.Server.prototype, 'getAccount').mockImplementation(async (id: string) => new Account(id, '1000'));
    vi.spyOn(rpc.Server.prototype, 'getLedgerEntries').mockImplementation(async () => ({
      latestLedger: 1,
      entries: [{ val: { type: 'contractData', contractData: { val: { type: 'scvContractInstance', instance: { executable: { type: 'contractExecutableWasm', wasmHash: { value: Buffer.from(code, 'hex') } } } } } } }],
    }) as never);
    vi.spyOn(rpc.Server.prototype, 'simulateTransaction').mockImplementation(async () => rpc.parseRawSimulation((simError
      ? { id: '1', latestLedger: 1, error: simError }
      : { id: '1', latestLedger: 1, minResourceFee: '250000', transactionData: new SorobanDataBuilder().setResourceFee('250000').build().toXdr('base64'), results: [{ auth: [], xdr: xdr.ScVal.scvVoid().toXdr('base64') }] }) as never) as never);
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('submits the signed call from a channel account, with the fee paid by PACTA', async () => {
    const b = body(transfer(cfg.usdcSac));
    const res = await post(b);
    expect(await res.json()).toMatchObject({ status: 'success', hash: 'h1', returnValue: 'AAAAAQ==' });
    const fb = submitted[0];
    expect(fb.feeSource).toBe(SPONSOR.publicKey());
    const inner: Transaction = fb.innerTransaction;
    expect(CHANNELS).toContain(inner.source);
    const op = inner.operations[0] as unknown as { func: xdr.HostFunction; auth: xdr.SorobanAuthorizationEntry[] };
    expect(op.func.toXdr('base64')).toBe(b.func);
    expect(op.auth.map((a) => a.toXdr('base64'))).toEqual([b.auth]); // exactly what the passkey signed
    expect(fake.tables.relay_tx[0]).toMatchObject({ wallet_address: WALLET, kind: 'soroban', contract_id: cfg.usdcSac, fn: 'transfer', status: 'success' });
  });

  it('re-uses the same signature on another channel after a clash', async () => {
    outcomes = [{ status: 'rejected', hash: 'x', feeCharged: 0, error: 'txFeeBumpInnerFailed:txBadSeq' }];
    const b = body(args(cfg.escrowId, 'release_milestone'));
    expect((await post(b)).status).toBe(200);
    expect(submitted).toHaveLength(2);
    expect(submitted[0].innerTransaction.source).not.toBe(submitted[1].innerTransaction.source);
    for (const t of submitted) expect((t.innerTransaction.operations[0] as any).auth[0].toXdr('base64')).toBe(b.auth);
  });

  it('skips a channel that does not exist, and says so when none do', async () => {
    const real = vi.mocked(rpc.Server.prototype.getAccount);
    real.mockRejectedValueOnce(new Error('Account not found'));
    expect((await post(body(transfer(cfg.usdcSac)))).status).toBe(200);
    real.mockRejectedValue(new Error('Account not found'));
    const res = await post(body(transfer(cfg.usdcSac)));
    expect([res.status, await res.json()]).toEqual([503, { error: 'relay_unavailable' }]);
  });

  it('pays only for PACTA wallets', async () => {
    code = 'ab'.repeat(32);
    const res = await post(body(transfer(cfg.usdcSac)));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'not_sponsored', reason: 'not_a_pacta_wallet' });
    expect(submitted).toHaveLength(0);
  });

  it('spends nothing when the network would refuse the signature or the call', async () => {
    simError = 'HostError: Error(Auth, InvalidAction)';
    const res = await post(body(transfer(cfg.usdcSac)));
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ status: 'failed', error: 'simulation_failed' });
    expect(submitted).toHaveLength(0);
    expect(fake.tables.relay_tx ?? []).toHaveLength(0);
  });

  it('keeps the hourly limit per wallet', async () => {
    process.env.RELAYER_WALLET_PER_HOUR = '2';
    for (let i = 0; i < 2; i++) expect((await post(body(transfer(cfg.usdcSac, BigInt(i + 1))))).status).toBe(200);
    const res = await post(body(transfer(cfg.usdcSac, 9n)));
    delete process.env.RELAYER_WALLET_PER_HOUR;
    expect(res.status).toBe(429);
  });

  it('refuses a malformed body', async () => {
    const b = body(transfer(cfg.usdcSac));
    for (const bad of [{}, { func: b.func }, { ...b, extra: 1 }, { ...b, auth: 5 }]) expect((await post(bad)).status).toBe(400);
  });
});
