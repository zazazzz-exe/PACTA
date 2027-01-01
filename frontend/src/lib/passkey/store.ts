import { fromBase64Url } from './webauthn';

// The passkey wallet this browser last used, so the next visit starts at "Sign in".
// Public information only: no key and nothing that can sign.
export interface SavedWallet {
  address: string;
  credentialId: string; // base64url
  publicKey: string; // base64url
  // The passkey exists but creating the wallet has not finished yet.
  pending?: boolean;
}

const KEY = 'pacta_passkey_wallet';

export function savedWallet(): SavedWallet | null {
  try {
    const w = JSON.parse(localStorage.getItem(KEY) ?? 'null') as SavedWallet | null;
    if (!w || !/^C[A-Z2-7]{55}$/.test(w.address) || fromBase64Url(w.credentialId).length < 16 || fromBase64Url(w.publicKey).length !== 65) return null;
    return w;
  } catch {
    return null;
  }
}

export function saveWallet(w: SavedWallet): void {
  try {
    const { address, credentialId, publicKey, pending } = w;
    localStorage.setItem(KEY, JSON.stringify({ address, credentialId, publicKey, ...(pending ? { pending } : {}) }));
  } catch {
    /* storage unavailable: the passkey still works, the user just picks it again */
  }
}

export function forgetWallet(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
}
