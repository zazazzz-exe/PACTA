import {
  Horizon,
  TransactionBuilder,
  Operation,
  BASE_FEE,
  Asset,
  Transaction,
} from '@stellar/stellar-sdk';
import { getActiveNetwork } from '../activeNetwork';
import { withDisplayValues } from '../prices';
import {
  type ChainAdapter,
  type AssetBalance,
  type SendParams,
  type QuoteParams,
  type Quote,
  type TxResult,
  parseBalances,
  type RawBalanceLine,
  NoRouteError,
  humanToBaseUnits,
} from './ChainAdapter';
import { assetFromId } from './stellarAssets';
import { parseActivity, type RawPaymentRecord, type ActivityItem } from '../activity';
import { signTransaction } from '../wallet';
import { relaySubmit, relayUsable, RelayError } from '../relay';
import { txExplorerUrl } from '../config';
import { isContractAddress } from '../format';
import { invokeWithPasskey } from '../passkey/invoke';
import { PaymentError, tokenError } from '../errors';
import { buildTokenTransfer, contractActivity, contractBalances, requirePactaWallet, tokenContract, transferArgs } from './contractWallet';
import { buildQuote, hasTrustline, DEFAULT_SLIPPAGE_BPS, type PathRecord } from '../convert';

export class StellarAdapter implements ChainAdapter {
  get chainId(): string {
    return `stellar:${getActiveNetwork().key === 'public' ? 'mainnet' : 'testnet'}`;
  }
  private _server?: Horizon.Server;
  private _serverHorizon?: string;
  private get server(): Horizon.Server {
    const { horizonUrl } = getActiveNetwork();
    if (!this._server || this._serverHorizon !== horizonUrl) {
      this._server = new Horizon.Server(horizonUrl);
      this._serverHorizon = horizonUrl;
    }
    return this._server;
  }

  // Listeners that want to hear when older activity of a passkey wallet has loaded.
  private listeners = new Map<string, Set<() => void>>();

  async getBalances(address: string): Promise<AssetBalance[]> {
    if (isContractAddress(address)) return withDisplayValues(await contractBalances(address));
    try {
      const account = await this.server.loadAccount(address);
      // Horizon balance lines match RawBalanceLine's shape (asset_type/balance/
      // asset_code/asset_issuer). Cast to the decoupled input type for parsing.
      const parsed = parseBalances(account.balances as unknown as RawBalanceLine[]);
      return withDisplayValues(parsed);
    } catch (e: unknown) {
      // A brand-new, unfunded account has no Horizon entry yet: show an empty
      // portfolio rather than an error.
      if (e && typeof e === 'object' && 'response' in e) {
        const status = (e as { response?: { status?: number } }).response?.status;
        if (status === 404) return [];
      }
      throw e;
    }
  }

  async getActivity(address: string, limit = 20): Promise<ActivityItem[]> {
    if (isContractAddress(address)) {
      return contractActivity(address, limit, () => this.listeners.get(address)?.forEach((f) => f()));
    }
    try {
      const page = await this.server
        .payments()
        .forAccount(address)
        .order('desc')
        .limit(limit)
        .call();
      return parseActivity(page.records as unknown as RawPaymentRecord[], address);
    } catch (e: unknown) {
      // Unfunded/brand-new account has no history yet.
      if (e && typeof e === 'object' && 'response' in e) {
        const status = (e as { response?: { status?: number } }).response?.status;
        if (status === 404) return [];
      }
      throw e;
    }
  }

  async send({ from, to, asset, amount }: SendParams): Promise<TxResult> {
    // Either side may be a passkey wallet, which only token contracts can pay. Any
    // other contract is refused: it may have no way to ever send the money on.
    await requirePactaWallet(to);
    if (isContractAddress(from)) {
      try {
        const r = await invokeWithPasskey(tokenContract(asset), 'transfer', transferArgs(from, to, amount));
        return { hash: r.hash, explorerUrl: txExplorerUrl(r.hash), status: 'success' };
      } catch (e) {
        throw tokenError(e);
      }
    }
    if (isContractAddress(to)) {
      const xdr = await buildTokenTransfer(from, to, asset, amount).catch((e) => {
        throw tokenError(e);
      });
      return this.signAndSubmit(xdr);
    }
    // Load the sender account for its current sequence number, build a single
    // payment operation, then hand the XDR to the shared signing chokepoint.
    const account = await this.server.loadAccount(from);
    const tx = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: getActiveNetwork().passphrase,
    })
      .addOperation(
        Operation.payment({
          destination: to,
          asset: assetFromId(asset),
          amount, // human decimal string, e.g. "1.5"
        }),
      )
      .setTimeout(180)
      .build();
    return this.signAndSubmit(tx.toXdr());
  }

  async getQuote({ from, to, amount, slippageBps }: QuoteParams): Promise<Quote> {
    const bps = slippageBps ?? DEFAULT_SLIPPAGE_BPS;
    const res = await this.server
      .strictSendPaths(assetFromId(from), amount, [assetFromId(to)])
      .call();
    const records = res.records as unknown as PathRecord[];
    if (records.length === 0) throw new NoRouteError();
    // Choose the path that yields the most of the destination asset.
    const best = records.reduce((a, b) =>
      humanToBaseUnits(b.destination_amount) > humanToBaseUnits(a.destination_amount) ? b : a,
    );
    return buildQuote(from, to, amount, best, bps);
  }

  async swap(quote: Quote): Promise<TxResult> {
    const sender = quote.sender;
    if (!sender) throw new Error('swap requires quote.sender (the source account)');
    // The network's exchange only works for classic accounts.
    if (isContractAddress(sender)) throw new PaymentError('no_convert');
    const account = await this.server.loadAccount(sender);
    // Authoritative trustline check from the freshly loaded account.
    const held = parseBalances(account.balances as unknown as RawBalanceLine[]);
    const addTrust = !hasTrustline(held, quote.to);
    const tx = buildConvertTx(account, {
      sendAsset: assetFromId(quote.from),
      sendAmount: quote.amountIn,
      destination: sender, // self-swap: receive into the same account
      destAsset: assetFromId(quote.to),
      destMin: quote.minReceived,
      path: quote.path.map(assetFromId),
      addTrust,
    });
    return this.signAndSubmit(tx.toXdr());
  }

  // Live account updates via a Horizon payments stream (cursor 'now'), with a
  // polling fallback if streaming is unavailable/errors, paused while the tab is
  // hidden. onChange is a signal ("something changed, refetch"), not data.
  subscribeAccount(address: string, onChange: () => void): () => void {
    let closed = false;
    let stopStream: (() => void) | undefined;
    let pollId: number | undefined;
    let reconnectTimer: number | undefined;

    const signal = () => {
      if (!closed) onChange();
    };
    const startPolling = () => {
      if (closed || pollId !== undefined) return;
      pollId = window.setInterval(signal, 12000);
    };
    const stopPolling = () => {
      if (pollId !== undefined) {
        window.clearInterval(pollId);
        pollId = undefined;
      }
    };
    const stopReconnect = () => {
      if (reconnectTimer !== undefined) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = undefined;
      }
    };
    // After a stream error we poll; also retry the stream after a backoff so a
    // transient Horizon hiccup doesn't leave us polling for the whole session.
    const scheduleReconnect = () => {
      if (reconnectTimer !== undefined || closed) return;
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = undefined;
        if (closed || document.hidden) return;
        stopPolling();
        startStream();
      }, 15000);
    };
    // Horizon has no stream for a contract, so passkey wallets are polled.
    const streams = !isContractAddress(address);
    const mine = this.listeners.get(address) ?? new Set();
    if (!streams) this.listeners.set(address, mine.add(signal));
    const startStream = () => {
      if (stopStream || closed) return;
      if (!streams) return startPolling();
      try {
        stopStream = this.server
          .payments()
          .forAccount(address)
          .cursor('now')
          .stream({
            onmessage: () => signal(),
            onerror: () => {
              // Stream dropped: close the errored handle before dropping the
              // reference, then fall back to polling until visibility restarts it.
              const s = stopStream;
              stopStream = undefined;
              s?.();
              startPolling();
              scheduleReconnect();
            },
          });
      } catch {
        startPolling();
      }
    };
    const stopAll = () => {
      stopStream?.();
      stopStream = undefined;
      stopPolling();
      stopReconnect();
    };
    const onVisibility = () => {
      if (document.hidden) {
        stopAll();
      } else {
        startStream();
        signal(); // immediate refresh on return to foreground
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    if (!document.hidden) startStream();

    return () => {
      closed = true;
      mine.delete(signal);
      stopAll();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }

  async signAndSubmit(xdr: string): Promise<TxResult> {
    // Single signing chokepoint for every write path. The wallet signs; the
    // PACTA fee relayer pays the network fee (testnet). If the relayer cannot
    // cover it, the same signed transaction goes straight to Horizon, which
    // works when the user holds XLM for the fee.
    const { signedTxXdr } = await signTransaction(xdr);
    if (await relayUsable()) {
      try {
        const r = await relaySubmit(signedTxXdr);
        return { hash: r.hash, explorerUrl: txExplorerUrl(r.hash), status: 'success' };
      } catch (e) {
        if (!(e instanceof RelayError) || !e.canFallBack) throw e;
      }
    }
    const signed = TransactionBuilder.fromXdr(signedTxXdr, getActiveNetwork().passphrase);
    const resp = await this.server.submitTransaction(signed);
    return { hash: resp.hash, explorerUrl: txExplorerUrl(resp.hash), status: 'success' };
  }
}

// Pure: builds the Convert transaction (one path-payment, optionally preceded by
// a changeTrust op). Exported so the operation shape is unit-testable without a
// network round-trip. Signing happens via signAndSubmit, never here.
// Any source TransactionBuilder accepts: a plain Account (tests) or a Horizon
// AccountResponse from loadAccount(). SDK v17 no longer treats AccountResponse
// as an Account, so type the parameter by what the builder takes.
type TxSource = ConstructorParameters<typeof TransactionBuilder>[0];

export function buildConvertTx(
  account: TxSource,
  opts: {
    sendAsset: Asset;
    sendAmount: string;
    destination: string;
    destAsset: Asset;
    destMin: string;
    path: Asset[];
    addTrust: boolean;
  },
): Transaction {
  const b = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: getActiveNetwork().passphrase,
  });
  if (opts.addTrust) {
    b.addOperation(Operation.changeTrust({ asset: opts.destAsset }));
  }
  b.addOperation(
    Operation.pathPaymentStrictSend({
      sendAsset: opts.sendAsset,
      sendAmount: opts.sendAmount,
      destination: opts.destination,
      destAsset: opts.destAsset,
      destMin: opts.destMin,
      path: opts.path,
    }),
  );
  return b.setTimeout(180).build();
}

// The single adapter the wallet layer imports. Swapping in an EvmAdapter later is
// a one-line change here.
export const adapter: ChainAdapter = new StellarAdapter();
