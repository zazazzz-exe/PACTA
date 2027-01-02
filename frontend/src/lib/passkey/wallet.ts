import { Address, rpc, scValToNative, xdr } from '@stellar/stellar-sdk';
import { WALLET_FACTORY_ID, WALLET_WASM_HASH } from '../config';
import { TESTNET } from '../networks';
import { relayCreateWallet } from '../relay';
import { addedPasskeyHandle, firstPasskeyHandle, recoverPublicKeys, walletAddressFor, walletFromHandle } from './address';
import { forgetWallet, savedWallet, saveWallet } from './store';
import { assertionMatches, createPasskey, fromBase64Url, PasskeyError, sameBytes, signWithPasskey, toBase64Url, type Assertion } from './webauthn';

// The passkey wallet (contracts/pacta-wallet): create it, find it again, and keep
// track of which one is open. Testnet only, like the contract. "Signed in" here only
// means the app knows whose wallet to show: every payment is still signed by the
// passkey and checked by the network.

export const MAX_PASSKEYS = 5; // the contract's own limit

export interface Signer {
  credentialId: Uint8Array;
  publicKey: Uint8Array;
}

export interface OpenWallet {
  address: string;
  credentialId: Uint8Array; // the passkey in use in this browser
}

let open: OpenWallet | null = null;
export const openPasskeyWallet = (): OpenWallet | null => open;
export const closePasskeyWallet = (): void => {
  open = null;
};

// The current passkeys of a wallet, read from the network, or null when the address
// is not a PACTA wallet: nothing there, or a contract running other code.
export async function readWallet(address: string): Promise<Signer[] | null> {
  const key = xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: new Address(address).toScAddress(),
      key: xdr.ScVal.scvLedgerKeyContractInstance(),
      durability: xdr.ContractDataDurability.persistent,
    }),
  );
  const entry = (await new rpc.Server(TESTNET.rpcUrl).getLedgerEntries(key)).entries[0];
  const val = entry?.val.type === 'contractData' ? entry.val.contractData.val : null;
  if (val?.type !== 'scvContractInstance') return null;
  const { executable, storage } = val.instance;
  if (executable.type !== 'contractExecutableWasm') return null;
  const code = [...executable.wasmHash.value].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (code !== WALLET_WASM_HASH) return null;
  for (const item of storage ?? []) {
    const name = scValToNative(item.key) as unknown;
    if (Array.isArray(name) && name[0] === 'Signers') {
      return (scValToNative(item.val) as { credential_id: Uint8Array; public_key: Uint8Array }[]).map((s) => ({
        credentialId: new Uint8Array(s.credential_id),
        publicKey: new Uint8Array(s.public_key),
      }));
    }
  }
  return null;
}

function use(address: string, signer: Signer): OpenWallet {
  saveWallet({ address, credentialId: toBase64Url(signer.credentialId), publicKey: toBase64Url(signer.publicKey) });
  open = { address, credentialId: signer.credentialId };
  return open;
}

const label = (what: string) => `${what}, ${new Date().toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })}`;

// Never 32 bytes, so a sign-in signature can never approve a transaction.
const signInChallenge = () => new TextEncoder().encode(`PACTA sign in ${toBase64Url(crypto.getRandomValues(new Uint8Array(24)))}`);

// One passkey, one wallet, no XLM and no seed phrase. If creating the wallet fails
// after the passkey was made (no connection, free setup busy), the next try finishes
// the same wallet instead of leaving a second passkey behind.
export async function signUp(): Promise<OpenWallet> {
  let w = savedWallet();
  if (w?.pending) {
    // The passkey may have been deleted since: a wallet only it can open would be lost.
    try {
      await signWithPasskey(signInChallenge(), [fromBase64Url(w.credentialId)]);
    } catch (e) {
      forgetWallet();
      throw e;
    }
  } else {
    const p = await createPasskey({ userHandle: firstPasskeyHandle(), label: label('PACTA wallet'), thisDevice: true });
    w = {
      address: walletAddressFor(WALLET_FACTORY_ID, p.credentialId, p.publicKey, TESTNET.passphrase),
      credentialId: toBase64Url(p.credentialId),
      publicKey: toBase64Url(p.publicKey),
      pending: true,
    };
    saveWallet(w);
  }
  const created = await relayCreateWallet(w.credentialId, w.publicKey);
  if (created !== w.address) throw new Error('The network created a different wallet address. Nothing was sent. Please try again later.');
  return use(w.address, { credentialId: fromBase64Url(w.credentialId), publicKey: fromBase64Url(w.publicKey) });
}

// Which wallet does this passkey open? The one this browser remembers, the one a
// passkey added later carries with it, or the one derived from the passkey's key.
async function findWallet(a: Assertion): Promise<{ address: string; signers: Signer[] } | null> {
  const saved = savedWallet();
  const known = saved && sameBytes(fromBase64Url(saved.credentialId), a.credentialId) ? saved.address : walletFromHandle(a.userHandle);
  const addresses = known
    ? [known]
    : (await recoverPublicKeys(a)).map((k) => walletAddressFor(WALLET_FACTORY_ID, a.credentialId, k, TESTNET.passphrase));
  for (const address of addresses) {
    const signers = await readWallet(address);
    if (signers) return { address, signers };
  }
  return null;
}

// Opens a wallet with a passkey. `any` lets the user pick any PACTA passkey on the
// device instead of the one used here last.
//
// `challenge` may fetch the server's identity-check message for the remembered
// wallet, so one prompt both opens the wallet and starts the session. Without an
// answer in time the wallet still opens, and `proof` is left out.
export async function signIn(
  opts: { any?: boolean; challenge?: (address: string) => Promise<string> } = {},
): Promise<OpenWallet & { proof?: Assertion }> {
  const saved = opts.any ? null : savedWallet();
  const message = saved && opts.challenge ? await withinSeconds(4, opts.challenge(saved.address)) : null;
  const a = await signWithPasskey(
    message ? ownershipChallenge(message) : signInChallenge(),
    saved ? [fromBase64Url(saved.credentialId)] : [],
  );
  const found = await findWallet(a);
  if (!found) throw new PasskeyError('no_wallet');
  const signer = found.signers.find((s) => sameBytes(s.credentialId, a.credentialId));
  if (!signer) {
    if (savedWallet()?.address === found.address) forgetWallet(); // so the next try offers every passkey
    throw new PasskeyError('removed');
  }
  if (!(await assertionMatches(a, signer.publicKey))) throw new PasskeyError('failed');
  return { ...use(found.address, signer), ...(message ? { proof: a } : {}) };
}

// Waiting longer could use up the tap that lets the browser show a passkey prompt.
async function withinSeconds<T>(s: number, p: Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((r) => (timer = setTimeout(() => r(null), s * 1000)));
  try {
    return await Promise.race([p.catch(() => null), late]);
  } finally {
    clearTimeout(timer);
  }
}

// The server's identity-check message as a passkey challenge. Only that readable
// message is ever signed: a transaction approval is 32 bytes, so a bad server cannot
// pass one off as a sign-in.
export function ownershipChallenge(message: string): Uint8Array {
  const bytes = new TextEncoder().encode(message);
  if (!message.startsWith('PACTA wants to verify you own this wallet.\n') || bytes.length <= 32) {
    throw new PasskeyError('failed');
  }
  return bytes;
}

// Answer the server's identity-check message with the passkey in use here.
export async function signOwnership(message: string): Promise<Assertion> {
  if (!open) throw new Error('Sign in with your passkey first.');
  return signWithPasskey(ownershipChallenge(message), [open.credentialId]);
}

// Make a backup passkey for the open wallet. It is not a signer yet: the wallet's
// current passkey has to approve it (passkeys.ts).
export async function createBackupPasskey(wallet: string, current: Signer[]): Promise<Signer> {
  return createPasskey({
    userHandle: addedPasskeyHandle(wallet),
    label: label('PACTA wallet backup'),
    exclude: current.map((s) => s.credentialId),
  });
}
