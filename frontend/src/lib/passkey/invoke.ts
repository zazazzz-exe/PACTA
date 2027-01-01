import { Account, Address, Operation, TransactionBuilder, authorizeEntry, rpc, xdr } from '@stellar/stellar-sdk';
import { TESTNET } from '../networks';
import { RelayError, relaySubmitAuth, type RelayResult } from '../relay';
import { signWithPasskey, type Assertion } from './webauthn';
import { openPasskeyWallet } from './wallet';

// Contract calls approved by a passkey. The wallet is a contract, so it signs an
// authorization entry for one exact call instead of a transaction; the PACTA relayer
// puts that entry in a transaction, pays the fee and submits it.

// How long an approval stays valid: about 8 minutes at 5 seconds per ledger.
const VALID_LEDGERS = 100;
// Simulations need a source account but never touch it.
const NO_ACCOUNT = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';

// The contract's PasskeySignature struct. Map keys must be in alphabetical order.
export function passkeySignature(a: Assertion): xdr.ScVal {
  const field = (name: string, bytes: Uint8Array) =>
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(name), val: xdr.ScVal.scvBytes(bytes) });
  return xdr.ScVal.scvMap([
    field('authenticator_data', a.authenticatorData),
    field('client_data_json', a.clientDataJSON),
    field('credential_id', a.credentialId),
    field('signature', a.signature),
  ]);
}

const signerOf = (e: xdr.SorobanAuthorizationEntry): string | null => {
  const c = e.credentials;
  const creds = c.type === 'sorobanCredentialsAddress' ? c.address : c.type === 'sorobanCredentialsAddressV2' ? c.addressV2 : null;
  return creds ? Address.fromScAddress(creds.address).toString() : null;
};

// Ask the passkey to approve an already simulated call, and submit it. `allow` picks
// which passkeys may sign; by default the one in use in this browser.
export async function approveAndSubmit(
  func: xdr.HostFunction,
  auth: xdr.SorobanAuthorizationEntry[],
  latestLedger: number,
  allow?: Uint8Array[],
): Promise<RelayResult> {
  const wallet = openPasskeyWallet();
  if (!wallet) throw new Error('Sign in with your passkey first.');
  // Every PACTA action needs the user's approval and nobody else's.
  if (auth.length !== 1 || signerOf(auth[0]) !== wallet.address) {
    throw new Error('This action needs an approval this wallet cannot give.');
  }
  const entry = await authorizeEntry(
    auth[0],
    async (_preimage, payload) => ({ signatureScVal: passkeySignature(await signWithPasskey(payload, allow ?? [wallet.credentialId])) }),
    latestLedger + VALID_LEDGERS,
    TESTNET.passphrase,
  );
  try {
    return await relaySubmitAuth(func.toXdr('base64'), entry.toXdr('base64'));
  } catch (e) {
    // The general message suggests paying the fee with XLM, which this wallet cannot.
    if (e instanceof RelayError && /^(wallet|daily)_cap$/.test(e.code)) {
      throw new Error("PACTA's free network fees are used up for today. Please try again tomorrow.");
    }
    throw e;
  }
}

export async function invokeWithPasskey(contract: string, fn: string, args: xdr.ScVal[], allow?: Uint8Array[]): Promise<RelayResult> {
  const op = Operation.invokeContractFunction({ contract, function: fn, args });
  const tx = new TransactionBuilder(new Account(NO_ACCOUNT, '0'), { fee: '100', networkPassphrase: TESTNET.passphrase })
    .addOperation(op)
    .setTimeout(60)
    .build();
  const sim = await new rpc.Server(TESTNET.rpcUrl).simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim)) throw new Error(rpc.Api.isSimulationError(sim) ? sim.error : 'The network could not check this action.');
  const built = tx.operations[0];
  if (built.type !== 'invokeHostFunction') throw new Error('not a contract call');
  return approveAndSubmit(built.func, sim.result?.auth ?? [], sim.latestLedger, allow);
}
