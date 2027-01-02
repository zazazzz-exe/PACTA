import { Client, xdr, rpc, type Agreement, type Reputation, contract as sdkContract } from 'pacta';
import { relayRestore, relaySubmit, relayUsable, RelayError } from './relay';

type AssembledTransaction<T> = sdkContract.AssembledTransaction<T>;
import { signTransaction } from './wallet';
import { getActiveNetwork } from './activeNetwork';
import { escrowConfigFor } from './escrowConfig';
import { isContractAddress } from './format';
import { tokenError } from './errors';
import { requirePactaWallet } from './adapters/contractWallet';
import { approveAndSubmit } from './passkey/invoke';
import { openPasskeyWallet } from './passkey/wallet';
import { xdr as sdkXdr } from '@stellar/stellar-sdk';

export { Status } from 'pacta';
export type { Agreement, Reputation };

// Resolve the escrow config for the network the wallet is on. Every UI path that
// reaches this module is gated on supportsPacts, so a null here should be
// unreachable; throw a clear message rather than silently target the wrong chain.
function activeEscrow() {
  const cfg = escrowConfigFor(getActiveNetwork());
  if (!cfg) throw new Error('Protected payments are not available on this network.');
  return cfg;
}

export function getContract(publicKey?: string) {
  const { contractId, rpcUrl, passphrase, readSource } = activeEscrow();
  return new Client({
    contractId,
    networkPassphrase: passphrase,
    rpcUrl,
    // A passkey wallet cannot be the source of a transaction, only approve a call.
    publicKey: publicKey && !isContractAddress(publicKey) ? publicKey : readSource,
    signTransaction,
  });
}

export interface WriteResult<T> {
  result: T;
  hash: string | undefined;
}

// ---------- reads (free simulation, no signing) ----------
export async function getCount(publicKey?: string): Promise<bigint> {
  const tx = await getContract(publicKey).get_count();
  return tx.result;
}

export async function getAgreement(id: bigint, publicKey?: string): Promise<Agreement> {
  const tx = await getContract(publicKey).get_agreement({ agreement_id: id });
  return tx.result.unwrap();
}

export async function getReputation(trader: string, publicKey?: string): Promise<Reputation> {
  const tx = await getContract(publicKey).get_reputation({ trader });
  return tx.result;
}

export async function getAllAgreements(publicKey?: string): Promise<Agreement[]> {
  const count = await getCount(publicKey);
  const ids: bigint[] = [];
  for (let i = 1n; i <= count; i++) ids.push(i);
  const settled = await Promise.allSettled(ids.map((id) => getAgreement(id, publicKey)));
  return settled
    .filter((r): r is PromiseFulfilledResult<Agreement> => r.status === 'fulfilled')
    .map((r) => r.value);
}

// ---------- writes (wallet-signed) ----------
const unwrap = (r: any) => (r?.unwrap ? r.unwrap() : r);

// The wallet signs; the PACTA fee relayer pays the fee and, if the escrow's
// storage has been archived, its restore (storage rent). When the relayer
// cannot cover it, the signed call is sent directly (the user's own XLM).
async function send<T>(from: string, tx: AssembledTransaction<any>): Promise<WriteResult<T>> {
  if (isContractAddress(from)) return sendWithPasskey<T>(from, tx);
  if (await relayUsable()) {
    const sim = tx.simulation as { restorePreamble?: { transactionData: { build(): { toXdr(f: 'base64'): string } } } } | undefined;
    if (sim?.restorePreamble) {
      await relayRestore(sim.restorePreamble.transactionData.build().toXdr('base64'));
      await tx.simulate();
    }
    await tx.sign({ signTransaction });
    try {
      const r = await relaySubmit(tx.signed!.toXDR());
      const result = r.returnValue ? unwrap(tx.options.parseResultXdr(xdr.ScVal.fromXdr(r.returnValue, 'base64'))) : undefined;
      return { result: result as T, hash: r.hash };
    } catch (e) {
      if (!(e instanceof RelayError) || !e.canFallBack) throw e;
      const sent = await tx.send();
      return { result: unwrap(sent.result) as T, hash: sent.sendTransactionResponse?.hash ?? sent.getTransactionResponse?.txHash };
    }
  }
  const sent = await tx.signAndSend();
  const result = unwrap(sent.result);
  const hash =
    sent.sendTransactionResponse?.hash ?? sent.getTransactionResponse?.txHash ?? undefined;
  return { result: result as T, hash };
}

// The passkey approves this exact call and the relayer submits it. There is no way to
// pay the fee from the wallet itself, so a refusal is shown instead of a fallback.
async function sendWithPasskey<T>(from: string, tx: AssembledTransaction<any>): Promise<WriteResult<T>> {
  if (openPasskeyWallet()?.address !== from) throw new Error('Sign in with your passkey first.');
  const sim = tx.simulation;
  if (!sim || !rpc.Api.isSimulationSuccess(sim)) {
    throw new Error(sim && rpc.Api.isSimulationError(sim) ? sim.error : 'The network could not check this action.');
  }
  const op = tx.built!.operations[0];
  if (op.type !== 'invokeHostFunction') throw new Error('not a contract call');
  // The bindings bundle their own copy of the Stellar SDK: hand over plain XDR.
  const r = await approveAndSubmit(
    sdkXdr.HostFunction.fromXdr(op.func.toXdr('base64'), 'base64'),
    (sim.result?.auth ?? []).map((a) => sdkXdr.SorobanAuthorizationEntry.fromXdr(a.toXdr('base64'), 'base64')),
    sim.latestLedger,
  );
  const result = r.returnValue ? unwrap(tx.options.parseResultXdr(xdr.ScVal.fromXdr(r.returnValue, 'base64'))) : undefined;
  return { result: result as T, hash: r.hash };
}

export interface CreateArgs {
  investor: string;
  trader: string;
  capital: bigint;
  bond: bigint;
  milestones: number;
  profit_share_bps: number;
  duration: bigint;
  token?: string; // optional SAC address override; defaults to escrow config settlementSac
}

export async function createAgreement(
  publicKey: string,
  args: CreateArgs,
): Promise<WriteResult<bigint>> {
  await requirePactaWallet(args.trader);
  const tx = await getContract(publicKey).create_agreement({
    investor: args.investor,
    trader: args.trader,
    token: args.token || activeEscrow().settlementSac,
    capital: args.capital,
    bond: args.bond,
    milestones: args.milestones,
    profit_share_bps: args.profit_share_bps,
    duration: args.duration,
  });
  return send<bigint>(publicKey, tx);
}

export async function postBond(publicKey: string, id: bigint): Promise<WriteResult<void>> {
  try {
    return await send<void>(publicKey, await getContract(publicKey).post_bond({ agreement_id: id }));
  } catch (e) {
    throw tokenError(e); // e.g. not enough balance
  }
}

export async function depositCapital(publicKey: string, id: bigint): Promise<WriteResult<void>> {
  try {
    return await send<void>(publicKey, await getContract(publicKey).deposit_capital({ agreement_id: id }));
  } catch (e) {
    throw tokenError(e); // e.g. not enough balance
  }
}

export async function releaseMilestone(publicKey: string, id: bigint): Promise<WriteResult<bigint>> {
  try {
    return await send<bigint>(publicKey, await getContract(publicKey).release_milestone({ agreement_id: id }));
  } catch (e) {
    throw tokenError(e); // e.g. the recipient cannot receive this asset
  }
}

export async function complete(publicKey: string, id: bigint): Promise<WriteResult<void>> {
  return send<void>(publicKey, await getContract(publicKey).complete({ agreement_id: id }));
}

export async function emergencyRefund(publicKey: string, id: bigint): Promise<WriteResult<void>> {
  return send<void>(publicKey, await getContract(publicKey).emergency_refund({ agreement_id: id }));
}

export async function cancel(publicKey: string, id: bigint): Promise<WriteResult<void>> {
  return send<void>(publicKey, await getContract(publicKey).cancel({ agreement_id: id }));
}

// Recipient (trader) exit from a Pending Pact: returns their bond (and any
// deposited capital to the sender) when the sender never funds it.
export async function reclaimBond(publicKey: string, id: bigint): Promise<WriteResult<void>> {
  return send<void>(publicKey, await getContract(publicKey).reclaim_bond({ agreement_id: id }));
}
