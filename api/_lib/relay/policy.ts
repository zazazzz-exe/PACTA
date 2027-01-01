import {
  Address,
  Asset,
  FeeBumpTransaction,
  Transaction,
  TransactionBuilder,
  xdr,
  type OperationRecord,
} from '@stellar/stellar-sdk';
import { ESCROW_FUNCTIONS, WALLET_FACTORY_FUNCTION, WALLET_FUNCTIONS, type RelayConfig } from './config.js';
import { signedBy, resourceFee } from './xdrUtil.js';

export { resourceFee };

// What the relayer agrees to pay fees for. Pure: no network, no database.
//   - our escrow's write calls (and the token transfers they authorize)
//   - USDC and XLM transfers (classic payment, or the token contract's transfer,
//     which is the only way to pay a passkey wallet)
//   - wallet operations: XLM / USDC payments, XLM <-> USDC path payments,
//     a USDC trustline
//   - wallet setup: the passkey wallet factory's `create`, only in a transaction
//     the relayer built itself (checkWalletSetup)
//   - the same escrow and transfer calls signed by a passkey wallet, and that
//     wallet adding or removing its own passkeys (checkPasskeyCall)
// Everything else is refused before any fee is spent.

export const MAX_OPS = 5;
export const MAX_VALIDITY_SECONDS = 15 * 60;

export type PolicyResult =
  | { ok: true; tx: Transaction; kind: 'classic' | 'soroban'; source: string; contract?: string; fn?: string; ops: string[] }
  | { ok: false; reason: string };

const no = (reason: string): PolicyResult => ({ ok: false, reason });

function allowedAsset(a: Asset, cfg: RelayConfig): boolean {
  return a.isNative() || (a.getCode() === cfg.usdc.getCode() && a.getIssuer() === cfg.usdc.getIssuer());
}

// A contract call is allowed if it is one of our escrow's write functions, or a
// token transfer on the USDC or XLM contracts (a payment, or the sub-calls the
// escrow's deposits and bonds authorize).
function allowedCall(contract: string, fn: string, cfg: RelayConfig): boolean {
  if (contract === cfg.escrowId) return (ESCROW_FUNCTIONS as readonly string[]).includes(fn);
  return (contract === cfg.usdcSac || contract === cfg.xlmSac) && fn === 'transfer';
}

function checkInvocation(inv: xdr.SorobanAuthorizedInvocation, cfg: RelayConfig): string | null {
  const f = inv.function;
  if (f.type !== 'sorobanAuthorizedFunctionTypeContractFn') return 'auth_not_contract_call';
  const args = f.contractFn;
  const contract = Address.fromScAddress(args.contractAddress).toString();
  const fn = args.functionName.toString();
  if (!allowedCall(contract, fn, cfg)) return 'auth_call_not_allowed';
  for (const sub of inv.subInvocations) {
    const r = checkInvocation(sub, cfg);
    if (r) return r;
  }
  return null;
}

export function checkUserTx(signedXdr: string, cfg: RelayConfig, nowSec = Math.floor(Date.now() / 1000)): PolicyResult {
  let parsed: Transaction | FeeBumpTransaction;
  try {
    parsed = TransactionBuilder.fromXDR(signedXdr, cfg.passphrase);
  } catch {
    return no('bad_xdr');
  }
  if (parsed instanceof FeeBumpTransaction) return no('already_fee_bumped');
  const tx = parsed;
  const source = tx.source;
  if (cfg.sponsor && source === cfg.sponsor.publicKey()) return no('sponsor_as_source');
  if (!signedBy(tx, source)) return no('not_signed_by_source');

  const max = Number(tx.timeBounds?.maxTime ?? 0);
  if (!max || max - nowSec > MAX_VALIDITY_SECONDS) return no('validity_too_long');
  if (max < nowSec) return no('expired');

  const ops = tx.operations as OperationRecord[];
  if (ops.length === 0 || ops.length > MAX_OPS) return no('op_count');
  for (const op of ops) {
    if (op.source && op.source !== source) return no('foreign_op_source');
  }

  const names = ops.map((o) => o.type);
  if (names.includes('invokeHostFunction')) {
    if (ops.length !== 1) return no('soroban_single_op');
    const op = ops[0];
    if (op.type !== 'invokeHostFunction') return no('soroban_single_op');
    const func = op.func;
    if (func.type !== 'hostFunctionTypeInvokeContract') return no('host_function_not_allowed');
    const args = func.invokeContract;
    const contract = Address.fromScAddress(args.contractAddress).toString();
    const fn = args.functionName.toString();
    if (!allowedCall(contract, fn, cfg)) return no('call_not_allowed');
    for (const entry of op.auth ?? []) {
      const r = checkInvocation(entry.rootInvocation, cfg);
      if (r) return no(r);
    }
    if (resourceFee(tx) > BigInt(cfg.maxTxFee)) return no('resource_fee_too_high');
    return { ok: true, tx, kind: 'soroban', source, contract, fn, ops: names };
  }

  for (const op of ops) {
    switch (op.type) {
      case 'payment':
        if (!allowedAsset(op.asset, cfg)) return no('asset_not_allowed');
        break;
      case 'pathPaymentStrictSend':
      case 'pathPaymentStrictReceive':
        if (![op.sendAsset, op.destAsset, ...op.path].every((a) => allowedAsset(a, cfg))) return no('asset_not_allowed');
        break;
      case 'changeTrust':
        if (!(op.line instanceof Asset) || op.line.isNative() || !allowedAsset(op.line, cfg)) return no('asset_not_allowed');
        break;
      default:
        return no(`op_not_allowed:${op.type}`);
    }
  }
  return { ok: true, tx, kind: 'classic', source, ops: names };
}

export type PasskeyCallResult =
  | { ok: true; func: xdr.HostFunction; entry: xdr.SorobanAuthorizationEntry; wallet: string; contract: string; fn: string }
  | { ok: false; reason: string };

// A call signed by a passkey wallet. The wallet is a contract, so it cannot be the
// source of a transaction: it signs one authorization entry, and the relayer builds
// the transaction around it. Accepted only when that entry is for exactly this call
// and comes from a contract address. Whether the address is a PACTA wallet is
// checked on chain by the endpoint, and the signature by the network.
export function checkPasskeyCall(funcXdr: string, authXdr: string, cfg: RelayConfig): PasskeyCallResult {
  const refuse = (reason: string): PasskeyCallResult => ({ ok: false, reason });
  let func: xdr.HostFunction;
  let entry: xdr.SorobanAuthorizationEntry;
  try {
    func = xdr.HostFunction.fromXdr(funcXdr, 'base64');
    entry = xdr.SorobanAuthorizationEntry.fromXdr(authXdr, 'base64');
  } catch {
    return refuse('bad_xdr');
  }
  if (func.type !== 'hostFunctionTypeInvokeContract') return refuse('host_function_not_allowed');

  const c = entry.credentials;
  const creds =
    c.type === 'sorobanCredentialsAddress' ? c.address : c.type === 'sorobanCredentialsAddressV2' ? c.addressV2 : null;
  if (!creds) return refuse('credentials_not_allowed'); // never the source account's own signature
  const wallet = Address.fromScAddress(creds.address).toString();
  if (!/^C[A-Z2-7]{55}$/.test(wallet)) return refuse('not_a_contract_wallet');
  if (creds.signature.type !== 'scvMap') return refuse('not_signed');

  const signed = entry.rootInvocation.function;
  if (signed.type !== 'sorobanAuthorizedFunctionTypeContractFn') return refuse('auth_not_contract_call');
  if (signed.contractFn.toXdr('base64') !== func.invokeContract.toXdr('base64')) return refuse('auth_for_another_call');

  const contract = Address.fromScAddress(func.invokeContract.contractAddress).toString();
  const fn = func.invokeContract.functionName.toString();
  if (contract === wallet) {
    if (!(WALLET_FUNCTIONS as readonly string[]).includes(fn)) return refuse('call_not_allowed');
    if (entry.rootInvocation.subInvocations.length) return refuse('auth_call_not_allowed');
  } else {
    if (!allowedCall(contract, fn, cfg)) return refuse('call_not_allowed');
    const r = checkInvocation(entry.rootInvocation, cfg);
    if (r) return refuse(r);
  }
  return { ok: true, func, entry, wallet, contract, fn };
}

// Wallet setup is a contract call the relayer signs as the source, so it is checked
// again after simulation, right before signing. No authorization entry is allowed:
// the factory needs none, and one could borrow the source's signature.
export function checkWalletSetup(tx: Transaction, cfg: RelayConfig): string | null {
  if (!cfg.channels.some((k) => k.publicKey() === tx.source)) return 'not_built_by_relayer';
  const ops = tx.operations as OperationRecord[];
  const op = ops[0];
  if (ops.length !== 1 || op.type !== 'invokeHostFunction' || op.source) return 'op_not_allowed';
  if (op.func.type !== 'hostFunctionTypeInvokeContract') return 'host_function_not_allowed';
  const call = op.func.invokeContract;
  if (Address.fromScAddress(call.contractAddress).toString() !== cfg.walletFactoryId) return 'call_not_allowed';
  if (call.functionName.toString() !== WALLET_FACTORY_FUNCTION) return 'call_not_allowed';
  if ((op.auth ?? []).length > 0) return 'auth_not_allowed';
  if (resourceFee(tx) > BigInt(cfg.maxTxFee)) return 'resource_fee_too_high';
  return null;
}
