import {
  Account,
  Address,
  TransactionBuilder,
  rpc,
  xdr,
  type Transaction,
} from '@stellar/stellar-sdk';
import { db } from './_lib/db.js';
import { clientIp, json, logError } from './_lib/http.js';
import { readSession } from './_lib/session.js';
import { hmacHex } from './_lib/kyc/hash.js';
import { WALLET_FACTORY_FUNCTION, relayConfig, type RelayConfig } from './_lib/relay/config.js';
import { channelBusy, shuffled } from './_lib/relay/channels.js';
import { checkPasskeyCall, checkUserTx, checkWalletSetup, resourceFee } from './_lib/relay/policy.js';
import { buildCreateWallet, buildPasskeyCall, parsePasskey, walletAddress } from './_lib/relay/wallet.js';
import { buildActivation, checkActivation, checkRestoreFootprint, buildRestore, type ActivationNeeds } from './_lib/relay/sponsor.js';
import { checkLimits, logPending, logSettled, logLine, type RelayKind } from './_lib/relay/ledger.js';
import { submitAndWait, type SubmitOutcome } from './_lib/relay/submit.js';
import { hex } from './_lib/relay/xdrUtil.js';

// PACTA fee relayer (docs/fee-relayer.md). Users never need XLM: the wallet
// signs its own transaction, the relayer checks it against an allowlist, wraps
// it in a fee bump paid by the PACTA sponsor account, and submits it. New
// wallets are activated with sponsored reserves (0 XLM), and archived escrow
// storage is restored at the relayer's cost.
//   GET  ?action=status            public: enabled, sponsor, limits
//   POST ?action=submit            { xdr }  user-signed transaction
//   POST ?action=activate          session: build the sponsored activation
//   POST ?action=activate-submit   session: { xdr } the signed activation
//   POST ?action=restore           { transactionData }  restore escrow storage
//   POST ?action=create-wallet     { credentialId, publicKey }  create a passkey wallet
//   POST ?action=submit-auth       { func, auth }  a call signed by a passkey wallet

const MAX_BODY = 64 * 1024;
const MIN_INCLUSION = 200n; // stroops per operation the relayer bids
const ACCOUNT_RESERVES = 2 * 5_000_000; // sponsored account: 2 base reserves
const TRUSTLINE_RESERVE = 5_000_000;
const CHANNEL_TRIES = 3;

const HORIZON = process.env.RELAYER_HORIZON_URL || 'https://horizon-testnet.stellar.org';

function server(cfg: RelayConfig) {
  return new rpc.Server(cfg.rpcUrl);
}

function sessionWallet(req: Request): string | null {
  try {
    return readSession(req);
  } catch (e) {
    logError('relay-session', e);
    return null;
  }
}

async function readBody(req: Request): Promise<Record<string, unknown> | null> {
  if (Number(req.headers.get('content-length') ?? '0') > MAX_BODY) return null;
  const raw = await req.text();
  if (raw.length > MAX_BODY) return null;
  try {
    const b = JSON.parse(raw);
    return typeof b === 'object' && b !== null && !Array.isArray(b) ? b : null;
  } catch {
    return null;
  }
}

const XLM = (stroops: number | null | undefined) => (stroops == null ? null : stroops / 1e7);

type OuterTx = Transaction | ReturnType<typeof TransactionBuilder.buildFeeBumpTransaction>;
interface Ready {
  tx: OuterTx;
  innerHash: string;
  feeMax: number;
}
interface Meta {
  wallet: string;
  ipHash: string | null;
  kind: RelayKind;
  reserves?: number;
  contract?: string;
  fn?: string;
  ops: string[];
  reply?: Record<string, unknown>;
}

// Reserve against the caps, submit, settle the log. One path for every kind.
// `next` prepares the same call again after a rejection that means another
// transaction used the channel first; null gives up. All tries share one log row,
// so a retry never counts twice against the limits.
async function sponsorAndSubmit(
  cfg: RelayConfig,
  p: Meta & Ready,
  next?: (rejected: string | undefined) => Promise<Ready | null>,
): Promise<Response> {
  const supa = db();
  const limits = await checkLimits(supa, cfg, { wallet: p.wallet, ipHash: p.ipHash, feeMax: p.feeMax, reserves: p.reserves, kind: p.kind });
  if (limits.ok === false) {
    logLine('refused', { reason: limits.reason, wallet: p.wallet, kind: p.kind });
    return json({ error: limits.reason }, 429);
  }
  const id = await logPending(supa, { wallet: p.wallet, ipHash: p.ipHash, kind: p.kind, contract: p.contract, fn: p.fn, ops: p.ops, feeMax: p.feeMax, reserves: p.reserves, innerHash: p.innerHash });
  let out: SubmitOutcome;
  let innerHash = p.innerHash;
  try {
    out = await submitAndWait(server(cfg), p.tx);
    while (out.status === 'rejected' && next) {
      const again = await next(out.error);
      if (!again) break;
      innerHash = again.innerHash;
      out = await submitAndWait(server(cfg), again.tx);
    }
  } catch (e) {
    // Unknown whether it reached the network: keep the full reservation.
    await logSettled(supa, id, { status: 'pending', error: 'submit_error' });
    throw e;
  }
  await logSettled(supa, id, { status: out.status, hash: out.hash, innerHash, feeCharged: out.feeCharged, error: out.error });
  logLine('submitted', { kind: p.kind, wallet: p.wallet, fn: p.fn, status: out.status, hash: out.hash, feeCharged: out.feeCharged, error: out.error });
  const body = { status: out.status, hash: out.hash, feeChargedXlm: XLM(out.feeCharged), returnValue: out.returnValue ?? null, error: out.error ?? null, ...p.reply };
  return json(body, out.status === 'success' || out.status === 'pending' ? 200 : 422);
}

// A contract call the relayer builds itself, with a channel account as the source:
// simulate, check, sign with the channel, wrap in the sponsor's fee bump.
class Refused extends Error {
  constructor(
    public reason: string,
    public status = 400,
  ) {
    super(reason);
  }
}

async function submitFromChannel(
  cfg: RelayConfig,
  build: (channel: Account) => Transaction,
  check: (sim: rpc.Api.SimulateTransactionSuccessResponse, inner: Transaction) => string | null,
  meta: Meta,
): Promise<Response> {
  const channels = shuffled(cfg.channels).slice(0, CHANNEL_TRIES);
  const prepare = async (): Promise<Ready | null> => {
    const channel = channels.shift();
    if (!channel) return null;
    const a = await server(cfg).getAccount(channel.publicKey()).catch((e) => {
      logLine('channel_unavailable', { channel: channel.publicKey(), error: String(e).slice(0, 200) });
      return null;
    });
    if (!a) return prepare(); // not set up yet, or the network did not answer: try another
    const draft = build(new Account(a.accountId(), a.sequenceNumber()));
    const sim = await server(cfg).simulateTransaction(draft);
    if (!rpc.Api.isSimulationSuccess(sim)) {
      logLine('simulation_failed', { wallet: meta.wallet, fn: meta.fn, error: rpc.Api.isSimulationError(sim) ? sim.error.slice(0, 300) : 'unknown' });
      throw new Refused('simulation_failed', 422);
    }
    const inner = rpc.assembleTransaction(draft, sim).build();
    const reason = check(sim, inner);
    if (reason) throw new Refused(reason);
    if (resourceFee(inner) > BigInt(cfg.maxTxFee)) throw new Refused('resource_fee_too_high');
    inner.sign(channel);
    const fb = feeBump(cfg, inner);
    if (!fb) throw new Refused('fee_too_high');
    return { tx: fb.tx, innerHash: hex(inner.hash()), feeMax: fb.feeMax };
  };
  try {
    const first = await prepare();
    if (!first) return json({ error: 'relay_unavailable' }, 503);
    return await sponsorAndSubmit(cfg, { ...meta, ...first }, async (error) => (channelBusy(error) ? prepare().catch(() => null) : null));
  } catch (e) {
    if (!(e instanceof Refused)) throw e;
    if (e.status === 422) return json({ status: 'failed', error: e.reason }, 422);
    return json({ error: 'not_sponsored', reason: e.reason }, 400);
  }
}

// Wrap a signed transaction in a fee bump the sponsor pays, bidding at least
// MIN_INCLUSION per operation and never below what the inner transaction already
// offers (the network requires that). Null when it would cost more than the cap.
function feeBump(cfg: RelayConfig, inner: Transaction) {
  const innerRate = (BigInt(inner.fee) - resourceFee(inner)) / BigInt(inner.operations.length);
  const base = innerRate > MIN_INCLUSION ? innerRate : MIN_INCLUSION;
  const tx = TransactionBuilder.buildFeeBumpTransaction(cfg.sponsor!, base.toString(), inner, cfg.passphrase);
  const feeMax = Number(tx.fee);
  if (feeMax > cfg.maxTxFee) return null;
  tx.sign(cfg.sponsor!);
  return { tx, feeMax };
}

// The hex hash of the code a contract runs: undefined when there is no contract at
// that address, null when it is not a Wasm contract (the token contracts).
async function contractCode(cfg: RelayConfig, id: string): Promise<string | null | undefined> {
  const key = xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: new Address(id).toScAddress(),
      key: xdr.ScVal.scvLedgerKeyContractInstance(),
      durability: xdr.ContractDataDurability.persistent,
    }),
  );
  const entry = (await server(cfg).getLedgerEntries(key)).entries[0];
  if (!entry) return undefined;
  const v = entry.val.type === 'contractData' ? entry.val.contractData.val : null;
  const exec = v?.type === 'scvContractInstance' ? v.instance.executable : null;
  return exec?.type === 'contractExecutableWasm' ? hex(exec.wasmHash.value) : null;
}

async function loadSponsor(cfg: RelayConfig): Promise<Account> {
  const a = await server(cfg).getAccount(cfg.sponsor!.publicKey());
  return new Account(a.accountId(), a.sequenceNumber());
}

async function activationNeeds(wallet: string, cfg: RelayConfig): Promise<ActivationNeeds> {
  const res = await fetch(`${HORIZON}/accounts/${wallet}`);
  if (res.status === 404) return { account: true, trustline: true };
  if (!res.ok) throw new Error(`horizon_${res.status}`);
  const acct = (await res.json()) as { balances: { asset_code?: string; asset_issuer?: string }[] };
  const has = acct.balances.some((b) => b.asset_code === cfg.usdc.getCode() && b.asset_issuer === cfg.usdc.getIssuer());
  return { account: false, trustline: !has };
}

const activationReserves = (n: ActivationNeeds) => (n.account ? ACCOUNT_RESERVES : 0) + (n.trustline ? TRUSTLINE_RESERVE : 0);

export async function handler(req: Request): Promise<Response> {
  const action = new URL(req.url).searchParams.get('action');
  const cfg = relayConfig();
  try {
    if (action === 'status' && req.method === 'GET') {
      return json({
        enabled: cfg.enabled,
        ...(cfg.offReason ? { reason: cfg.offReason } : {}),
        network: 'testnet',
        sponsor: cfg.enabled ? cfg.sponsor!.publicKey() : null,
        maxTxFeeXlm: XLM(cfg.maxTxFee),
        walletDailyCapXlm: XLM(cfg.walletDailyCap),
        walletFactory: cfg.walletFactoryId,
      });
    }
    if (req.method !== 'POST' || !['submit', 'activate', 'activate-submit', 'restore', 'create-wallet', 'submit-auth'].includes(action ?? '')) {
      return json({ error: 'not_found' }, 404);
    }
    if (!cfg.enabled) return json({ error: 'relay_unavailable' }, 503);
    const ip = clientIp(req);
    const ipHash = ip ? hmacHex(ip) : null;

    if (action === 'submit') {
      const body = await readBody(req);
      if (!body || typeof body.xdr !== 'string' || Object.keys(body).length !== 1) return json({ error: 'bad_request' }, 400);
      const policy = checkUserTx(body.xdr, cfg);
      if (policy.ok === false) {
        logLine('not_sponsored', { reason: policy.reason });
        return json({ error: 'not_sponsored', reason: policy.reason }, 400);
      }
      const inner = policy.tx;
      const fb = feeBump(cfg, inner);
      if (!fb) return json({ error: 'not_sponsored', reason: 'fee_too_high' }, 400);
      return await sponsorAndSubmit(cfg, {
        tx: fb.tx,
        innerHash: hex(inner.hash()),
        wallet: policy.source,
        ipHash,
        kind: policy.kind,
        feeMax: fb.feeMax,
        contract: policy.contract,
        fn: policy.fn,
        ops: policy.ops,
      });
    }

    if (action === 'restore') {
      const body = await readBody(req);
      if (!body || typeof body.transactionData !== 'string') return json({ error: 'bad_request' }, 400);
      let data: xdr.SorobanTransactionData;
      try {
        data = xdr.SorobanTransactionData.fromXdr(body.transactionData, 'base64');
      } catch {
        return json({ error: 'bad_request' }, 400);
      }
      const fp = data.resources.footprint;
      const needsCode = [...fp.readOnly, ...fp.readWrite].some((k) => k.type === 'contractCode');
      const reason = checkRestoreFootprint(data, cfg, needsCode ? Buffer.from((await contractCode(cfg, cfg.escrowId)) ?? '', 'hex') : null);
      if (reason) return json({ error: 'not_sponsored', reason }, 400);
      const tx = buildRestore(await loadSponsor(cfg), data, cfg);
      tx.sign(cfg.sponsor!);
      return await sponsorAndSubmit(cfg, {
        tx,
        innerHash: hex(tx.hash()),
        wallet: cfg.sponsor!.publicKey(),
        ipHash,
        kind: 'restore',
        feeMax: Number(tx.fee),
        ops: ['restoreFootprint'],
      });
    }

    // No session: this is how a passkey user gets a wallet in the first place. The
    // new-account limits (per IP and per day) apply, as for activations.
    if (action === 'create-wallet') {
      const passkey = parsePasskey(await readBody(req));
      if (!passkey) return json({ error: 'bad_request' }, 400);
      const address = walletAddress(cfg.walletFactoryId, passkey, cfg.passphrase);
      if ((await contractCode(cfg, address)) !== undefined) return json({ status: 'success', address, existing: true });
      return await submitFromChannel(
        cfg,
        (channel) => buildCreateWallet(channel, passkey, cfg),
        (sim, inner) => {
          // The factory must agree on the address before anything is paid or shown.
          const created = sim.result?.retval;
          if (created?.type !== 'scvAddress' || Address.fromScAddress(created.address).toString() !== address) {
            throw new Error('create_wallet_address_mismatch');
          }
          return checkWalletSetup(inner, cfg);
        },
        {
          wallet: address,
          ipHash,
          kind: 'activation',
          contract: cfg.walletFactoryId,
          fn: WALLET_FACTORY_FUNCTION,
          ops: ['invokeHostFunction'],
          reply: { address, existing: false },
        },
      );
    }

    // A passkey wallet's call. No session: the passkey's signature over this exact
    // call is the proof, and the network checks it again.
    if (action === 'submit-auth') {
      const body = await readBody(req);
      if (!body || typeof body.func !== 'string' || typeof body.auth !== 'string' || Object.keys(body).length !== 2) {
        return json({ error: 'bad_request' }, 400);
      }
      const call = checkPasskeyCall(body.func, body.auth, cfg);
      if (call.ok === false) {
        logLine('not_sponsored', { reason: call.reason });
        return json({ error: 'not_sponsored', reason: call.reason }, 400);
      }
      if ((await contractCode(cfg, call.wallet)) !== cfg.walletWasmHash) {
        return json({ error: 'not_sponsored', reason: 'not_a_pacta_wallet' }, 400);
      }
      return await submitFromChannel(cfg, (channel) => buildPasskeyCall(channel, call.func, call.entry, cfg), () => null, {
        wallet: call.wallet,
        ipHash,
        kind: 'soroban',
        contract: call.contract,
        fn: call.fn,
        ops: ['invokeHostFunction'],
      });
    }

    // Activation needs a wallet session (the wallet proved it owns the address).
    const wallet = sessionWallet(req);
    if (!wallet) return json({ error: 'unauthorized' }, 401);

    if (action === 'activate') {
      const needs = await activationNeeds(wallet, cfg);
      if (!needs.account && !needs.trustline) return json({ activated: true });
      const tx = buildActivation(await loadSponsor(cfg), wallet, needs, cfg);
      tx.sign(cfg.sponsor!);
      return json({ activated: false, needs, xdr: tx.toXDR(), networkPassphrase: cfg.passphrase });
    }

    // activate-submit
    const body = await readBody(req);
    if (!body || typeof body.xdr !== 'string') return json({ error: 'bad_request' }, 400);
    const checked = checkActivation(body.xdr, wallet, cfg);
    if (checked.ok === false) return json({ error: 'not_sponsored', reason: checked.reason }, 400);
    const ops = checked.tx.operations.map((o) => o.type);
    const needs = { account: ops.includes('createAccount'), trustline: ops.includes('changeTrust') };
    return await sponsorAndSubmit(cfg, {
      tx: checked.tx,
      innerHash: hex(checked.tx.hash()),
      wallet,
      ipHash,
      kind: 'activation',
      feeMax: Number(checked.tx.fee),
      reserves: activationReserves(needs),
      ops,
    });
  } catch (e) {
    logError('relay', e);
    return json({ error: 'server_error' }, 500);
  }
}

export default { fetch: handler };
