import { p256 } from '@noble/curves/p256';
import { Address, StrKey, hash, xdr } from '@stellar/stellar-sdk';
import { signedDigest, type Assertion } from './webauthn';

// Where the factory puts a passkey's wallet: the standard contract address for
// (factory, sha256(credentialId || publicKey)). Same rule as the relayer
// (api/_lib/relay/wallet.ts) and contracts/pacta-wallet-factory.
export function walletAddressFor(factoryId: string, credentialId: Uint8Array, publicKey: Uint8Array, passphrase: string): string {
  const seed = new Uint8Array(credentialId.length + publicKey.length);
  seed.set(credentialId);
  seed.set(publicKey, credentialId.length);
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(new TextEncoder().encode(passphrase)),
      contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
        new xdr.ContractIdPreimageFromAddress({ address: new Address(factoryId).toScAddress(), salt: hash(seed) }),
      ),
    }),
  );
  return StrKey.encodeContract(hash(preimage.toXdr()));
}

// A passkey never shows its public key again after it is created, but every
// signature narrows it down to two keys. On a new device the app derives both
// addresses and uses the one where a wallet exists, so no list of users and their
// wallets is kept anywhere.
export async function recoverPublicKeys(a: Assertion): Promise<Uint8Array[]> {
  const digest = await signedDigest(a);
  const sig = p256.Signature.fromCompact(a.signature);
  const keys: Uint8Array[] = [];
  for (const bit of [0, 1]) {
    try {
      keys.push(sig.addRecoveryBit(bit).recoverPublicKey(digest).toRawBytes(false));
    } catch {
      /* no key for this bit */
    }
  }
  return keys;
}

// User handles: what a passkey carries with it to other devices.
//   0x00 + random: a wallet's first passkey (the address is derived as above)
//   0x01 + the wallet's contract id + random: a passkey added later
// The random part keeps a password manager from replacing one passkey with another.
const FIRST = 0;
const ADDED = 1;

const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export const firstPasskeyHandle = (): Uint8Array => new Uint8Array([FIRST, ...random(16)]);
export const addedPasskeyHandle = (wallet: string): Uint8Array =>
  new Uint8Array([ADDED, ...StrKey.decodeContract(wallet), ...random(8)]);

export function walletFromHandle(handle: Uint8Array | null): string | null {
  if (!handle || handle.length !== 41 || handle[0] !== ADDED) return null;
  return StrKey.encodeContract(handle.slice(1, 33));
}
