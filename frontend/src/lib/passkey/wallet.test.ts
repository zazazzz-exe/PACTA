import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Address, SorobanDataBuilder, StrKey, buildAuthorizationEntryPreimage, hash, nativeToScVal, rpc, scValToNative, xdr } from '@stellar/stellar-sdk';
import { WALLET_FACTORY_ID, WALLET_WASM_HASH } from '../config';
import { TESTNET } from '../networks';
import { fakeAuthenticator } from './testing';

const relay = vi.hoisted(() => ({ create: vi.fn(), submitAuth: vi.fn() }));
vi.mock('../relay', () => ({ RelayError: class extends Error {}, relayCreateWallet: relay.create, relaySubmitAuth: relay.submitAuth }));

import { walletAddressFor } from './address';
import { savedWallet } from './store';
import { closePasskeyWallet, openPasskeyWallet, ownershipChallenge, readWallet, signIn, signOwnership, signUp } from './wallet';
import { addPasskey, removePasskey } from './passkeys';
import { approveAndSubmit, invokeWithPasskey } from './invoke';
import { fromBase64Url, toBase64Url } from './webauthn';

// The network: wallet address -> its signers.
let chain: Map<string, { credentialId: Uint8Array; publicKey: Uint8Array }[]>;
let code: string;
let dev: ReturnType<typeof fakeAuthenticator>;

beforeEach(() => {
  dev = fakeAuthenticator();
  chain = new Map();
  code = WALLET_WASM_HASH;
  closePasskeyWallet();
  relay.create.mockReset().mockImplementation(async (id: string, key: string) => {
    const address = walletAddressFor(WALLET_FACTORY_ID, fromBase64Url(id), fromBase64Url(key), TESTNET.passphrase);
    chain.set(address, [{ credentialId: fromBase64Url(id), publicKey: fromBase64Url(key) }]);
    return address;
  });
  // Runs signer changes like the contract does.
  relay.submitAuth.mockReset().mockImplementation(async (func: string) => {
    const f = xdr.HostFunction.fromXdr(func, 'base64');
    if (f.type !== 'hostFunctionTypeInvokeContract') throw new Error('unexpected');
    const fn = f.invokeContract.functionName.toString();
    if (fn !== 'add_signer' && fn !== 'remove_signer') return { hash: 'h', returnValue: null };
    const address = Address.fromScAddress(f.invokeContract.contractAddress).toString();
    const [id, key] = f.invokeContract.args.map((a) => new Uint8Array(scValToNative(a) as Uint8Array));
    const list = chain.get(address)!;
    if (fn === 'add_signer') list.push({ credentialId: id, publicKey: key });
    else chain.set(address, list.filter((s) => toBase64Url(s.credentialId) !== toBase64Url(id)));
    return { hash: 'h', returnValue: null };
  });
  vi.spyOn(rpc.Server.prototype, 'getLedgerEntries').mockImplementation(async (...keys) => {
    const k = keys[0] as xdr.LedgerKey;
    const address = k.type === 'contractData' ? Address.fromScAddress(k.contractData.contract).toString() : '';
    const signers = chain.get(address);
    if (!signers) return { entries: [], latestLedger: 1 } as never;
    const instance = {
      executable: { type: 'contractExecutableWasm', wasmHash: { value: Uint8Array.from(code.match(/../g)!, (h) => parseInt(h, 16)) } },
      storage: [
        {
          key: xdr.ScVal.scvVec([xdr.ScVal.scvSymbol('Signers')]),
          val: nativeToScVal(signers.map((s) => ({ credential_id: s.credentialId, public_key: s.publicKey }))),
        },
      ],
    };
    return { latestLedger: 1, entries: [{ val: { type: 'contractData', contractData: { val: { type: 'scvContractInstance', instance } } } }] } as never;
  });
  vi.spyOn(rpc.Server.prototype, 'simulateTransaction').mockImplementation(async (tx) => {
    const op = (tx as any).operations[0];
    const wallet = openPasskeyWallet()!.address;
    return rpc.parseRawSimulation({
      id: '1', latestLedger: 500, minResourceFee: '1', transactionData: new SorobanDataBuilder().build().toXdr('base64'),
      results: [{ xdr: xdr.ScVal.scvVoid().toXdr('base64'), auth: [entryFor(wallet, op.func).toXdr('base64')] }],
    } as never) as never;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const addOnNewDevice = () => {
  dev.state.device++;
  return addPasskey();
};

function entryFor(address: string, func: xdr.HostFunction) {
  if (func.type !== 'hostFunctionTypeInvokeContract') throw new Error('unexpected');
  return new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddressV2(
      new xdr.SorobanAddressCredentials({ address: new Address(address).toScAddress(), nonce: 9n, signatureExpirationLedger: 0, signature: xdr.ScVal.scvVoid() }),
    ),
    rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(func.invokeContract),
      subInvocations: [],
    }),
  });
}

describe('sign up', () => {
  it('makes one passkey and opens the wallet at the address the factory gives it', async () => {
    const w = await signUp();
    expect(dev.prompts).toEqual(['create']);
    expect(chain.has(w.address)).toBe(true);
    expect(openPasskeyWallet()?.address).toBe(w.address);
  });

  it('keeps only public information in the browser', async () => {
    const w = await signUp();
    const saved = JSON.parse([...dev.storage.values()].join(''));
    expect(saved).toEqual({ address: w.address, credentialId: toBase64Url(dev.passkeys[0].id), publicKey: toBase64Url(dev.passkeys[0].publicKey) });
  });

  it('finishes the same wallet after a failure, without a second passkey', async () => {
    relay.create.mockRejectedValueOnce(new Error('network'));
    await expect(signUp()).rejects.toThrow('network');
    expect(openPasskeyWallet()).toBeNull();
    const address = savedWallet()!.address;
    expect((await signUp()).address).toBe(address);
    expect(dev.passkeys).toHaveLength(1);
    expect(savedWallet()!.pending).toBeUndefined();
  });

  it('starts over when the unfinished passkey is gone from the device', async () => {
    relay.create.mockRejectedValueOnce(new Error('network'));
    await expect(signUp()).rejects.toThrow();
    dev.passkeys.length = 0;
    await expect(signUp()).rejects.toMatchObject({ code: 'closed' });
    await signUp();
    expect(dev.passkeys).toHaveLength(1);
  });

  it('leaves nothing behind when the prompt is closed', async () => {
    dev.state.closeNext = true;
    await expect(signUp()).rejects.toMatchObject({ code: 'closed' });
    expect(savedWallet()).toBeNull();
    expect(relay.create).not.toHaveBeenCalled();
  });
});

describe('sign in', () => {
  it('opens the wallet this browser remembers', async () => {
    const { address } = await signUp();
    closePasskeyWallet();
    expect((await signIn()).address).toBe(address);
  });

  it('finds the wallet on a new device from the first passkey alone', async () => {
    const { address } = await signUp();
    closePasskeyWallet();
    dev.storage.clear();
    expect((await signIn()).address).toBe(address);
    expect(savedWallet()!.address).toBe(address);
  });

  it('finds the wallet from a backup passkey', async () => {
    const { address } = await signUp();
    await addOnNewDevice();
    dev.storage.clear();
    dev.passkeys.shift(); // the first device is lost
    expect((await signIn()).address).toBe(address);
  });

  it('refuses a removed passkey, and one without a wallet', async () => {
    const { address } = await signUp();
    await addOnNewDevice();
    chain.set(address, chain.get(address)!.slice(1));
    await expect(signIn()).rejects.toMatchObject({ code: 'removed' });
    chain.clear();
    dev.storage.clear();
    await expect(signIn()).rejects.toMatchObject({ code: 'no_wallet' });
  });

  it('never signs 32 bytes, so a sign-in cannot approve a payment', async () => {
    await signUp();
    const spy = vi.spyOn(navigator.credentials, 'get');
    await signIn();
    const challenge = spy.mock.calls[0][0]!.publicKey!.challenge as Uint8Array;
    expect(challenge.length).toBeGreaterThan(32);
  });
});

describe("the server's identity check", () => {
  const MESSAGE = 'PACTA wants to verify you own this wallet.\nAddress: C\nNonce: n';
  const challengeOf = (a: { clientDataJSON: Uint8Array }) => JSON.parse(new TextDecoder().decode(a.clientDataJSON)).challenge;

  it('opens the remembered wallet and answers the check with one prompt', async () => {
    const { address } = await signUp();
    dev.prompts.length = 0;
    const ask = vi.fn(async () => MESSAGE);
    const w = await signIn({ challenge: ask });
    expect(ask).toHaveBeenCalledWith(address);
    expect(dev.prompts).toEqual(['get']);
    expect(challengeOf(w.proof!)).toBe(toBase64Url(new TextEncoder().encode(MESSAGE)));
  });

  it('still opens the wallet when the server is down', async () => {
    const { address } = await signUp();
    const w = await signIn({ challenge: () => Promise.reject(new Error('down')) });
    expect(w.address).toBe(address);
    expect(w.proof).toBeUndefined();
  });

  it('never signs anything but the readable message, such as a transaction', async () => {
    await signUp();
    dev.prompts.length = 0;
    await expect(signOwnership('x'.repeat(32))).rejects.toMatchObject({ code: 'failed' });
    await expect(signIn({ challenge: async () => 'x'.repeat(32) })).rejects.toMatchObject({ code: 'failed' });
    expect(() => ownershipChallenge('PACTA')).toThrow();
    expect(dev.prompts).toEqual([]);
    expect(challengeOf(await signOwnership(MESSAGE))).toBe(toBase64Url(new TextEncoder().encode(MESSAGE)));
  });
});

describe('which contracts are PACTA wallets', () => {
  it('only those running the wallet code', async () => {
    const { address } = await signUp();
    expect(await readWallet(address)).toHaveLength(1);
    code = 'ab'.repeat(32);
    expect(await readWallet(address)).toBeNull();
    expect(await readWallet(WALLET_FACTORY_ID)).toBeNull();
  });
});

describe('backup passkeys', () => {
  it('adds one, approved by the current passkey', async () => {
    const { address } = await signUp();
    dev.prompts.length = 0;
    await addOnNewDevice();
    expect(dev.prompts).toEqual(['create', 'get']);
    expect(chain.get(address)!.map((s) => toBase64Url(s.credentialId))).toEqual(dev.passkeys.map((p) => toBase64Url(p.id)));
  });

  it('removes one with the approval of a passkey that stays', async () => {
    const { address } = await signUp();
    await addOnNewDevice();
    const spy = vi.spyOn(navigator.credentials, 'get');
    await removePasskey(dev.passkeys[0].id);
    const allowed = spy.mock.calls[0][0]!.publicKey!.allowCredentials!.map((c) => toBase64Url(c.id as Uint8Array));
    expect(allowed).toEqual([toBase64Url(dev.passkeys[1].id)]);
    expect(chain.get(address)).toHaveLength(1);
  });

  it('asks only for the approval when that step failed the first time', async () => {
    const { address } = await signUp();
    relay.submitAuth.mockRejectedValueOnce(new Error('network'));
    await expect(addOnNewDevice()).rejects.toThrow('network');
    dev.prompts.length = 0;
    await addPasskey();
    expect(dev.prompts).toEqual(['get']);
    expect(dev.passkeys).toHaveLength(2);
    expect(chain.get(address)).toHaveLength(2);
  });

  it('does not put a second passkey for the wallet on the same device', async () => {
    const { address } = await signUp();
    await expect(addPasskey()).rejects.toMatchObject({ code: 'exists' });
    expect(chain.get(address)).toHaveLength(1);
  });

  it('keeps the last passkey, and stops at five', async () => {
    await signUp();
    await expect(removePasskey(dev.passkeys[0].id)).rejects.toThrow('only passkey');
    for (let i = 0; i < 4; i++) await addOnNewDevice();
    await expect(addPasskey()).rejects.toThrow('up to 5');
  });
});

describe('approving a call', () => {
  const func = (fn: string) =>
    xdr.HostFunction.hostFunctionTypeInvokeContract(new xdr.InvokeContractArgs({ contractAddress: new Address(WALLET_FACTORY_ID).toScAddress(), functionName: fn, args: [] } as never));

  it('signs the exact network payload, in the form the contract reads', async () => {
    const { address } = await signUp();
    await invokeWithPasskey(WALLET_FACTORY_ID, 'x', []);
    const [sentFunc, sentAuth] = relay.submitAuth.mock.calls[0] as [string, string];
    expect(sentFunc).toBe(func('x').toXdr('base64'));
    const entry = xdr.SorobanAuthorizationEntry.fromXdr(sentAuth, 'base64');
    if (entry.credentials.type !== 'sorobanCredentialsAddressV2') throw new Error('unexpected');
    const creds = entry.credentials.addressV2;
    expect(Address.fromScAddress(creds.address).toString()).toBe(address);
    expect(creds.signatureExpirationLedger).toBe(600);
    if (creds.signature.type !== 'scvMap') throw new Error('unexpected');
    expect(creds.signature.map!.map((m) => scValToNative(m.key))).toEqual(['authenticator_data', 'client_data_json', 'credential_id', 'signature']);
    const clientData = JSON.parse(new TextDecoder().decode(scValToNative(creds.signature.map![1].val) as Uint8Array));
    const payload = hash(buildAuthorizationEntryPreimage(entry, 600, TESTNET.passphrase).toXdr());
    expect(clientData.challenge).toBe(toBase64Url(payload));
  });

  it("refuses to sign for another wallet, or more than one approval", async () => {
    const { address } = await signUp();
    const other = StrKey.encodeContract(new Uint8Array(32).fill(3));
    dev.prompts.length = 0;
    await expect(approveAndSubmit(func('x'), [entryFor(other, func('x'))], 1)).rejects.toThrow('cannot give');
    await expect(approveAndSubmit(func('x'), [entryFor(address, func('x')), entryFor(other, func('x'))], 1)).rejects.toThrow('cannot give');
    await expect(approveAndSubmit(func('x'), [], 1)).rejects.toThrow('cannot give');
    expect(dev.prompts).toEqual([]);
  });

  it('sends nothing when the prompt is closed', async () => {
    await signUp();
    dev.state.closeNext = true;
    await expect(invokeWithPasskey(WALLET_FACTORY_ID, 'x', [])).rejects.toMatchObject({ code: 'closed' });
    expect(relay.submitAuth).not.toHaveBeenCalled();
  });
});

it('derives the same address as the relayer', () => {
  // The same example is in api/_tests/relay-wallet.test.ts.
  const address = walletAddressFor(WALLET_FACTORY_ID, new Uint8Array(20).fill(5), new Uint8Array(65).fill(6), TESTNET.passphrase);
  expect(address).toBe('CCCYSKYDQNEZA3VUXA7GKDDEUZSGG36F7TOEMV6MJZ6TZNKJ7FYJB6YS');
});
