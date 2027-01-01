import { xdr } from '@stellar/stellar-sdk';
import { invokeWithPasskey } from './invoke';
import { forgetWallet, savedWallet } from './store';
import { createBackupPasskey, MAX_PASSKEYS, openPasskeyWallet, readWallet, type Signer } from './wallet';
import { sameBytes, toBase64Url } from './webauthn';

// Add and remove the open wallet's passkeys. The network is the only list.

async function current(): Promise<{ address: string; signers: Signer[] }> {
  const wallet = openPasskeyWallet();
  const signers = wallet && (await readWallet(wallet.address));
  if (!wallet || !signers) throw new Error('Sign in with your passkey first.');
  return { address: wallet.address, signers };
}

// Two prompts: make the new passkey, then approve it with the current one.
export async function addPasskey(): Promise<void> {
  const { address, signers } = await current();
  if (signers.length >= MAX_PASSKEYS) throw new Error(`A wallet can have up to ${MAX_PASSKEYS} passkeys. Remove one first.`);
  const added = await createBackupPasskey(address, signers);
  await invokeWithPasskey(address, 'add_signer', [xdr.ScVal.scvBytes(added.credentialId), xdr.ScVal.scvBytes(added.publicKey)]);
}

// Approved by a passkey that stays. That proves one of the others really works before
// this one is gone, so nobody locks themselves out with a passkey that does not.
export async function removePasskey(credentialId: Uint8Array): Promise<void> {
  const { address, signers } = await current();
  const staying = signers.filter((s) => !sameBytes(s.credentialId, credentialId));
  if (staying.length === signers.length) return; // already gone
  if (!staying.length) throw new Error('This is your only passkey. Add another one before you remove it.');
  await invokeWithPasskey(address, 'remove_signer', [xdr.ScVal.scvBytes(credentialId)], staying.map((s) => s.credentialId));
  if (savedWallet()?.credentialId === toBase64Url(credentialId)) forgetWallet();
}
