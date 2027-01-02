import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Account, Address, SorobanDataBuilder, StrKey, TransactionBuilder, nativeToScVal, rpc, xdr } from '@stellar/stellar-sdk';
import { TESTNET, MAINNET } from '../networks';
import { setActiveNetworkFromPassphrase } from '../activeNetwork';

const m = vi.hoisted(() => ({ readWallet: vi.fn(), invoke: vi.fn() }));
vi.mock('../passkey/wallet', () => ({ readWallet: m.readWallet, openPasskeyWallet: () => null }));
vi.mock('../wallet', () => ({ signTransaction: vi.fn() }));
vi.mock('../passkey/invoke', () => ({ invokeWithPasskey: m.invoke, approveAndSubmit: vi.fn() }));

import { buildTokenTransfer, contractActivity, contractBalances, parseTransferEvent, tokenContract } from './contractWallet';
import { adapter } from './StellarAdapter';

const WALLET = StrKey.encodeContract(new Uint8Array(32).fill(21));
const OTHER = StrKey.encodeContract(new Uint8Array(32).fill(22));
const USER = 'GCO474RPUM4AOF5T4JA55YIFJKP5B3743F6AXD5M65WBB4SNLFTL43PS';
const XLM = { code: 'XLM' };
const USDC = TESTNET.knownAssets.find((a) => a.code === 'USDC')!;

const event = (p: { from?: string; to?: string; value?: xdr.ScVal; asset?: typeof USDC | typeof XLM; id?: string }) =>
  ({
    id: p.id ?? '1',
    type: 'contract',
    contractId: tokenContract(p.asset ?? USDC),
    topic: [xdr.ScVal.scvSymbol('transfer'), new Address(p.from ?? USER).toScVal(), new Address(p.to ?? WALLET).toScVal(), xdr.ScVal.scvString('USDC:G')],
    value: p.value ?? nativeToScVal(25_000_000n, { type: 'i128' }),
    ledgerClosedAt: '2027-01-02T00:00:00Z',
    txHash: 'tx',
  }) as unknown as rpc.Api.EventResponse;

beforeEach(() => {
  setActiveNetworkFromPassphrase(TESTNET.passphrase);
  m.readWallet.mockReset().mockResolvedValue([]);
  m.invoke.mockReset().mockResolvedValue({ hash: 'h', returnValue: null });
});
afterEach(() => {
  vi.restoreAllMocks();
  setActiveNetworkFromPassphrase(TESTNET.passphrase);
});

describe('balances of a passkey wallet', () => {
  it('shows every known asset, also at zero', async () => {
    vi.spyOn(rpc.Server.prototype, 'getAssetBalance').mockImplementation(async (_a, asset) =>
      ({ latestLedger: 1, balanceEntry: asset.getCode() === 'USDC' ? { amount: '123000000', authorized: true, clawback: false } : undefined }) as never);
    const b = await contractBalances(WALLET);
    expect(b.map((x) => x.asset.code).sort()).toEqual(['USDC', 'XLM']);
    expect(b.find((x) => x.asset.code === 'USDC')).toMatchObject({ amount: '12.3', baseUnits: 123_000_000n });
    expect(b.find((x) => x.asset.code === 'XLM')).toMatchObject({ baseUnits: 0n });
  });
});

describe('activity of a passkey wallet', () => {
  const codeOf = (c: string) => (c === tokenContract(USDC) ? 'USDC' : undefined);
  it('reads payments in and out', () => {
    expect(parseTransferEvent(event({}), WALLET, codeOf)).toMatchObject({ kind: 'received', counterparty: USER, assetCode: 'USDC', amount: '2.5', hash: 'tx' });
    expect(parseTransferEvent(event({ from: WALLET, to: OTHER }), WALLET, codeOf)).toMatchObject({ kind: 'sent', counterparty: OTHER });
  });
  it('reads the amount when a payment carries a destination id', () => {
    const value = nativeToScVal({ amount: 7n, to_muxed_id: 1n }, { type: { amount: ['symbol', 'i128'], to_muxed_id: ['symbol', 'u64'] } });
    expect(parseTransferEvent(event({ value }), WALLET, codeOf)).toMatchObject({ amount: '0.0000007' });
  });
  it('ignores tokens PACTA does not know, and payments between others', () => {
    expect(parseTransferEvent(event({ asset: XLM }), WALLET, codeOf)).toBeNull();
    expect(parseTransferEvent(event({ to: OTHER }), WALLET, codeOf)).toBeNull();
  });
  it('shows the newest stretch first, then tells the page when older items arrive', async () => {
    let latest = 30_000;
    vi.spyOn(rpc.Server.prototype, 'getHealth').mockImplementation(async () => ({ status: 'healthy', latestLedger: latest, oldestLedger: 1, ledgerRetentionWindow: 1 }) as never);
    const windows: [number, number][] = [];
    vi.spyOn(rpc.Server.prototype, 'getEvents').mockImplementation(async (r) => {
      const { startLedger, endLedger } = r as { startLedger: number; endLedger: number };
      windows.push([startLedger, endLedger]);
      const at = [25_000, 15_000, 30_005].filter((l) => l >= startLedger && l < endLedger);
      return { events: at.map((l) => event({ id: String(l).padStart(8, '0') })), latestLedger: latest } as never;
    });
    const more = vi.fn();
    expect(await contractActivity(WALLET, 20, more)).toHaveLength(1);
    await vi.waitFor(() => expect(more).toHaveBeenCalledOnce());
    expect((await contractActivity(WALLET, 20, more)).map((i) => i.id)).toEqual(['00025000', '00015000']);
    // No gap and no overlap, and never more than the network allows per request.
    const sorted = [...windows].sort((a, b) => a[0] - b[0]);
    sorted.slice(1).forEach((w, i) => expect(w[0]).toBe(sorted[i][1]));
    for (const [from, to] of windows) expect(to - from).toBeLessThanOrEqual(10_000);
    // Later reads only ask for what is new.
    windows.length = 0;
    latest = 30_010;
    expect(await contractActivity(WALLET, 20, more)).toHaveLength(3);
    expect(windows).toEqual([[30_001, 30_011]]);
  });
});

describe('sending', () => {
  it('from a passkey wallet: a token transfer approved by the passkey', async () => {
    const r = await adapter.send({ from: WALLET, to: USER, asset: USDC, amount: '1.5' });
    expect(r.hash).toBe('h');
    const [contract, fn, args] = m.invoke.mock.calls[0] as [string, string, xdr.ScVal[]];
    expect([contract, fn]).toEqual([tokenContract(USDC), 'transfer']);
    expect(args[2].toXdr('base64')).toBe(nativeToScVal(15_000_000n, { type: 'i128' }).toXdr('base64'));
  });

  it('to a contract that is not a PACTA wallet: refused before anything is signed', async () => {
    m.readWallet.mockResolvedValue(null);
    for (const from of [WALLET, USER]) {
      await expect(adapter.send({ from, to: OTHER, asset: XLM, amount: '1' })).rejects.toMatchObject({ code: 'not_a_wallet' });
    }
    expect(m.invoke).not.toHaveBeenCalled();
  });

  it('to a passkey wallet on mainnet: refused, those wallets only exist on testnet', async () => {
    setActiveNetworkFromPassphrase(MAINNET.passphrase);
    await expect(adapter.send({ from: USER, to: WALLET, asset: XLM, amount: '1' })).rejects.toMatchObject({ code: 'not_a_wallet' });
  });

  it('explains token contract errors', async () => {
    for (const [n, code] of [[10, 'no_balance'], [13, 'no_trustline'], [6, 'no_account']] as const) {
      m.invoke.mockRejectedValueOnce(new Error(`HostError: Error(Contract, #${n})`));
      await expect(adapter.send({ from: WALLET, to: USER, asset: USDC, amount: '1' })).rejects.toMatchObject({ code });
    }
  });

  it('from a normal account to a passkey wallet: a call on the token contract', async () => {
    vi.spyOn(rpc.Server.prototype, 'getAccount').mockResolvedValue(new Account(USER, '5'));
    vi.spyOn(rpc.Server.prototype, 'simulateTransaction').mockResolvedValue({
      ...(rpc.parseRawSimulation({ id: '1', latestLedger: 1, minResourceFee: '100', transactionData: new SorobanDataBuilder().build().toXdr('base64'), results: [{ auth: [], xdr: xdr.ScVal.scvVoid().toXdr('base64') }] } as never) as rpc.Api.SimulateTransactionSuccessResponse),
    });
    const tx = TransactionBuilder.fromXDR(await buildTokenTransfer(USER, WALLET, XLM, '2'), TESTNET.passphrase) as any;
    expect(tx.source).toBe(USER);
    const call = tx.operations[0].func.invokeContract;
    expect(Address.fromScAddress(call.contractAddress).toString()).toBe(tokenContract(XLM));
    expect(call.functionName.toString()).toBe('transfer');
  });

  it('cannot convert', async () => {
    await expect(adapter.swap({ sender: WALLET, from: USDC, to: XLM } as never)).rejects.toMatchObject({ code: 'no_convert' });
  });
});
