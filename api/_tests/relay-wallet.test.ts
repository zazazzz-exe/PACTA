import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createECDH, createHash } from 'node:crypto';
import { Account, Address, FeeBumpTransaction, Keypair, Operation, SorobanDataBuilder, StrKey, Transaction, TransactionBuilder, rpc, xdr } from '@stellar/stellar-sdk';
import { fakeSupabase, type FakeDb } from '../_lib/testing/fakeSupabase';
import { relayConfig } from '../_lib/relay/config';
import { checkUserTx, checkWalletSetup } from '../_lib/relay/policy';
import { buildCreateWallet, parsePasskey, walletAddress } from '../_lib/relay/wallet';

let fake: FakeDb;
vi.mock('../_lib/db', () => ({ db: () => fake }));
const submitted: FeeBumpTransaction[] = [];
vi.mock('../_lib/relay/submit', () => ({
  submitAndWait: async (_s: unknown, tx: FeeBumpTransaction) => {
    submitted.push(tx);
    return { status: 'success', hash: 'h1', feeCharged: 500_000 };
  },
}));
const { handler } = await import('../relay');

const PASS = 'Test SDF Network ; September 2015';
const SPONSOR = Keypair.fromRawEd25519Seed(Buffer.alloc(32, 60));
const FACTORY = StrKey.encodeContract(Buffer.alloc(32, 7));
const OTHER_CONTRACT = StrKey.encodeContract(Buffer.alloc(32, 8));

function passkey(seed: number) {
  const ec = createECDH('prime256v1');
  ec.setPrivateKey(Buffer.alloc(32, seed));
  const publicKey = ec.getPublicKey();
  const credentialId = createHash('sha256').update(String(seed)).digest();
  return { credentialId, publicKey, body: { credentialId: credentialId.toString('base64url'), publicKey: publicKey.toString('base64url') } };
}
const P = passkey(1);
const create = (body: unknown, ip = '203.0.113.9') =>
  handler(
    new Request('https://pacta.test/api/relay?action=create-wallet', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify(body),
    }),
  );

let onChain: boolean;
let simReturns: (tx: Transaction) => string; // the address the factory answers with
let simAuth: xdr.SorobanAuthorizationEntry[];
let resourceFee: string;

beforeEach(() => {
  process.env.RELAYER_SECRET_KEY = SPONSOR.secret();
  process.env.RELAYER_WALLET_FACTORY_ID = FACTORY;
  process.env.KYC_HASH_SECRET = 'test-hash-secret';
  fake = fakeSupabase({ autoId: ['relay_tx'] });
  submitted.length = 0;
  onChain = false;
  simAuth = [];
  resourceFee = '400000';
  simReturns = (tx) => {
    const op = tx.operations[0] as Operation.InvokeHostFunction;
    const args = (op.func as any).invokeContract.args.map((a: any) => Buffer.from(a.bytes.value));
    return walletAddress(FACTORY, { credentialId: args[0], publicKey: args[1] }, PASS);
  };
  vi.spyOn(rpc.Server.prototype, 'getAccount').mockImplementation(async (id: string) => new Account(id, '1000'));
  vi.spyOn(rpc.Server.prototype, 'getLedgerEntries').mockImplementation(async () => ({ entries: onChain ? [{}] : [], latestLedger: 1 }) as never);
  vi.spyOn(rpc.Server.prototype, 'simulateTransaction').mockImplementation(async (tx) => rpc.parseRawSimulation({
    id: '1',
    latestLedger: 1,
    minResourceFee: resourceFee,
    transactionData: new SorobanDataBuilder().setResourceFee(resourceFee).build().toXdr('base64'),
    results: [{ auth: simAuth.map((a) => a.toXdr('base64')), xdr: new Address(simReturns(tx as Transaction)).toScVal().toXdr('base64') }],
  } as never) as never);
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.RELAYER_SECRET_KEY;
  delete process.env.RELAYER_WALLET_FACTORY_ID;
});

describe('create-wallet', () => {
  it('creates the passkey wallet with every fee paid by PACTA, and logs it', async () => {
    const res = await create(P.body);
    const address = walletAddress(FACTORY, P, PASS);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: 'success', hash: 'h1', address, existing: false });

    const fb = submitted[0];
    expect(fb).toBeInstanceOf(FeeBumpTransaction);
    expect(fb.feeSource).toBe(SPONSOR.publicKey());
    const op = fb.innerTransaction.operations as Operation.InvokeHostFunction[];
    expect(op).toHaveLength(1);
    const call = (op[0].func as any).invokeContract;
    expect(Address.fromScAddress(call.contractAddress).toString()).toBe(FACTORY);
    expect(call.functionName.toString()).toBe('create');
    expect(fake.tables.relay_tx[0]).toMatchObject({ wallet_address: address, kind: 'activation', contract_id: FACTORY, fn: 'create', status: 'success' });
    expect(JSON.stringify(fake.tables.relay_tx)).not.toContain('203.0.113.9');
  });

  it('returns an existing wallet without paying for anything', async () => {
    onChain = true;
    const body = await (await create(P.body)).json();
    expect(body).toEqual({ status: 'success', address: walletAddress(FACTORY, P, PASS), existing: true });
    expect(submitted).toHaveLength(0);
  });

  it('refuses malformed passkeys before touching the network', async () => {
    const offCurve = Buffer.from(P.publicKey);
    offCurve[64] ^= 1;
    const compressed = Buffer.concat([Buffer.from([2]), P.publicKey.subarray(1)]);
    const bad = [
      {},
      { ...P.body, extra: 1 },
      { ...P.body, credentialId: 5 },
      { ...P.body, credentialId: Buffer.alloc(15).toString('base64url') },
      { ...P.body, credentialId: Buffer.alloc(256).toString('base64url') },
      { ...P.body, credentialId: P.credentialId.toString('base64') + '==' },
      { ...P.body, publicKey: offCurve.toString('base64url') },
      { ...P.body, publicKey: compressed.toString('base64url') },
      { ...P.body, publicKey: P.publicKey.subarray(0, 64).toString('base64url') },
    ];
    for (const b of bad) expect((await create(b)).status, JSON.stringify(b)).toBe(400);
    expect(rpc.Server.prototype.getLedgerEntries).not.toHaveBeenCalled();
    expect(submitted).toHaveLength(0);
  });

  it('caps new wallets per IP per day', async () => {
    for (let i = 1; i <= 3; i++) expect((await create(passkey(i).body)).status).toBe(200);
    const res = await create(passkey(4).body);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: 'activation_cap' });
    expect((await create(passkey(4).body, '198.51.100.7')).status).toBe(200);
  });

  it('pays nothing when the factory answers with another address', async () => {
    simReturns = () => OTHER_CONTRACT;
    expect((await create(P.body)).status).toBe(500);
    expect(submitted).toHaveLength(0);
  });

  it('never signs a call that asks for an authorization, or costs over the cap', async () => {
    simAuth = [
      new xdr.SorobanAuthorizationEntry({
        credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
        rootInvocation: new xdr.SorobanAuthorizedInvocation({
          function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
            new xdr.InvokeContractArgs({ contractAddress: new Address(FACTORY).toScAddress(), functionName: 'create', args: [] } as never),
          ),
          subInvocations: [],
        }),
      }),
    ];
    expect(await (await create(P.body)).json()).toEqual({ error: 'not_sponsored', reason: 'auth_not_allowed' });
    simAuth = [];
    resourceFee = '10000001';
    expect(await (await create(P.body)).json()).toEqual({ error: 'not_sponsored', reason: 'resource_fee_too_high' });
    expect(submitted).toHaveLength(0);
  });

  it('is off without a sponsor', async () => {
    process.env.RELAYER_SECRET_KEY = '';
    expect((await create(P.body)).status).toBe(503);
  });
});

describe('policy', () => {
  const cfg = () => relayConfig();
  const sponsorTx = (contract: string, fn: string, source?: string) =>
    new TransactionBuilder(new Account(source ?? SPONSOR.publicKey(), '1'), { fee: '100', networkPassphrase: PASS })
      .addOperation(Operation.invokeContractFunction({ contract, function: fn, args: [] }))
      .setTimeout(60)
      .build();

  it('allows only the factory create call, built by the relayer', () => {
    const ok = buildCreateWallet(new Account(SPONSOR.publicKey(), '1'), parsePasskey(P.body)!, cfg());
    expect(checkWalletSetup(ok, cfg())).toBeNull();
    expect(checkWalletSetup(sponsorTx(OTHER_CONTRACT, 'create'), cfg())).toBe('call_not_allowed');
    expect(checkWalletSetup(sponsorTx(FACTORY, 'wallet_wasm'), cfg())).toBe('call_not_allowed');
    const user = Keypair.fromRawEd25519Seed(Buffer.alloc(32, 61)).publicKey();
    expect(checkWalletSetup(sponsorTx(FACTORY, 'create', user), cfg())).toBe('not_built_by_relayer');
    expect(checkWalletSetup(ok, { ...cfg(), walletFactoryId: null })).toBe('no_wallet_factory');
  });

  it('does not let a user transaction use it to skip the new-wallet limits', () => {
    const user = Keypair.fromRawEd25519Seed(Buffer.alloc(32, 61));
    const tx = sponsorTx(FACTORY, 'create', user.publicKey());
    tx.sign(user);
    expect(checkUserTx(tx.toXDR(), cfg())).toEqual({ ok: false, reason: 'call_not_allowed' });
  });

  it('gives each credential id and key pair its own address', () => {
    const other = passkey(2);
    const a = walletAddress(FACTORY, P, PASS);
    expect(a).toMatch(/^C[A-Z2-7]{55}$/);
    expect(walletAddress(FACTORY, { ...P, publicKey: other.publicKey }, PASS)).not.toBe(a);
    expect(walletAddress(FACTORY, { ...P, credentialId: other.credentialId }, PASS)).not.toBe(a);
  });
});
