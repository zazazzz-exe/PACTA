import { Account, Address, Asset, Operation, TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr } from '@stellar/stellar-sdk';
import { getActiveNetwork } from '../activeNetwork';
import type { ActivityItem } from '../activity';
import { baseUnitsToHuman, humanToBaseUnits, type AssetBalance, type AssetId } from './ChainAdapter';
import { PaymentError } from '../errors';
import { isContractAddress } from '../format';
import { readWallet } from '../passkey/wallet';
import { assetFromId } from './stellarAssets';

// Reads and transfers for passkey wallets. They are contracts, so Horizon does not
// know them: balances come from the token contracts and activity from their events.

const server = () => new rpc.Server(getActiveNetwork().rpcUrl);

export const tokenContract = (asset: AssetId): string => assetFromId(asset).contractId(getActiveNetwork().passphrase);

// A contract that is not a PACTA wallet may have no way to ever send money on, and
// PACTA wallets only exist on testnet: on any other network the address is empty.
export async function requirePactaWallet(address: string): Promise<void> {
  if (!isContractAddress(address)) return;
  if (getActiveNetwork().key !== 'testnet' || !(await readWallet(address))) throw new PaymentError('not_a_wallet');
}

// Every asset the app knows, also at zero: a contract needs no trustline, so each one
// can be received right away.
export async function contractBalances(address: string): Promise<AssetBalance[]> {
  const net = getActiveNetwork();
  return Promise.all(
    net.knownAssets.map(async (asset) => {
      const sac = asset.issuer ? new Asset(asset.code, asset.issuer) : Asset.native();
      const { balanceEntry } = await server().getAssetBalance(address, sac, net.passphrase);
      const baseUnits = BigInt(balanceEntry?.amount ?? '0');
      return { asset, amount: baseUnitsToHuman(baseUnits), baseUnits };
    }),
  );
}

export function transferArgs(from: string, to: string, amount: string): xdr.ScVal[] {
  return [new Address(from).toScVal(), new Address(to).toScVal(), nativeToScVal(humanToBaseUnits(amount), { type: 'i128' })];
}

// A normal account paying a passkey wallet. A classic payment cannot reach a contract,
// so this calls the token contract. Returns the transaction ready to be signed.
export async function buildTokenTransfer(from: string, to: string, asset: AssetId, amount: string): Promise<string> {
  const s = server();
  const account = await s.getAccount(from);
  const tx = new TransactionBuilder(new Account(account.accountId(), account.sequenceNumber()), {
    fee: '100',
    networkPassphrase: getActiveNetwork().passphrase,
  })
    .addOperation(Operation.invokeContractFunction({ contract: tokenContract(asset), function: 'transfer', args: transferArgs(from, to, amount) }))
    .setTimeout(180)
    .build();
  const sim = await s.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim)) throw new Error(rpc.Api.isSimulationError(sim) ? sim.error : 'The network could not check this payment.');
  return rpc.assembleTransaction(tx, sim).build().toXdr();
}

// ---------------------------------------------------------------- activity

// The network's servers keep about 7 days of events and read 10,000 ledgers (about 14
// hours) per request. The newest stretch is read first and shown; the rest of the week
// is read once in the background. Kept in memory for this visit only.
const WINDOW = 10_000;
const PARALLEL = 3;

interface History {
  items: Map<string, ActivityItem>;
  newest: number; // last ledger already read
  backfill: Promise<void> | null;
}
const histories = new Map<string, History>();

const symbol = (s: string) => xdr.ScVal.scvSymbol(s).toXdr('base64');

export function parseTransferEvent(e: rpc.Api.EventResponse, address: string, codeOf: (contract: string) => string | undefined): ActivityItem | null {
  const code = codeOf(e.contractId?.toString() ?? '');
  if (!code || e.topic.length < 3) return null;
  const from = String(scValToNative(e.topic[1]));
  const to = String(scValToNative(e.topic[2]));
  if (from !== address && to !== address) return null;
  // The amount alone, or a map with it when the payment carries a destination id.
  const v = scValToNative(e.value) as bigint | { amount: bigint };
  const amount = typeof v === 'bigint' ? v : v.amount;
  if (typeof amount !== 'bigint' || amount <= 0n) return null;
  const received = to === address;
  return {
    id: e.id,
    kind: received ? 'received' : 'sent',
    counterparty: received ? from : to,
    assetCode: code,
    amount: baseUnitsToHuman(amount),
    createdAt: e.ledgerClosedAt,
    hash: e.txHash,
  };
}

async function readEvents(address: string, from: number, to: number, into: History): Promise<void> {
  const net = getActiveNetwork();
  const codes = new Map(net.knownAssets.map((a) => [tokenContract(a), a.code]));
  const me = new Address(address).toScVal().toXdr('base64');
  const filters: rpc.Api.EventFilter[] = [
    {
      type: 'contract',
      contractIds: [...codes.keys()],
      topics: [
        [symbol('transfer'), me, '*', '**'],
        [symbol('transfer'), '*', me, '**'],
      ],
    },
  ];
  const page = await server().getEvents({ startLedger: from, endLedger: to, filters, limit: 1000 });
  for (const e of page.events) {
    const item = parseTransferEvent(e, address, (c) => codes.get(c));
    if (item) into.items.set(item.id, item);
  }
}

export async function contractActivity(address: string, limit: number, onMore: () => void): Promise<ActivityItem[]> {
  const key = `${getActiveNetwork().key}:${address}`;
  const { latestLedger, oldestLedger } = await server().getHealth();
  let h = histories.get(key);
  const gap = h ? latestLedger - h.newest : Infinity;
  if (!h || gap > WINDOW) {
    const start = Math.max(oldestLedger + 20, latestLedger - WINDOW + 1);
    const fresh: History = { items: h?.items ?? new Map(), newest: latestLedger, backfill: null };
    await readEvents(address, start, latestLedger + 1, fresh);
    histories.set(key, fresh);
    h = fresh;
    const windows: [number, number][] = [];
    for (let end = start; end > oldestLedger + 20; end -= WINDOW) windows.push([Math.max(oldestLedger + 20, end - WINDOW), end]);
    const before = fresh.items.size;
    fresh.backfill = Promise.all(
      Array.from({ length: PARALLEL }, async () => {
        // A window that fails is left out: older items are a convenience, and the
        // page links to the full history.
        for (let w = windows.shift(); w; w = windows.shift()) await readEvents(address, w[0], w[1], fresh).catch(() => {});
      }),
    ).then(() => {
      if (fresh.items.size > before) onMore();
    });
  } else if (gap > 0) {
    await readEvents(address, h.newest + 1, latestLedger + 1, h);
    h.newest = latestLedger;
  }
  return [...h.items.values()].sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, limit);
}
