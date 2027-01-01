import { p256 } from '@noble/curves/p256';

// The browser's passkey API (WebAuthn), reduced to what a PACTA wallet needs, in the
// exact formats contracts/pacta-wallet accepts. The private key never leaves the
// user's device or password manager.

export type PasskeyErrorCode = 'unsupported' | 'closed' | 'exists' | 'no_wallet' | 'removed' | 'failed';

const MESSAGES: Record<PasskeyErrorCode, string> = {
  unsupported: 'This browser or device does not support passkeys. Try another browser, or connect a Stellar wallet.',
  closed: 'The passkey prompt was closed or timed out. Please try again.',
  exists: 'This device already has a passkey for this wallet. Choose another device or a security key.',
  no_wallet: 'We found no PACTA wallet for that passkey. Choose another passkey, or create a wallet.',
  removed: 'That passkey cannot open this wallet: it was removed, or adding it was never finished. Use another one.',
  failed: 'The passkey did not work. Please try again.',
};

export class PasskeyError extends Error {
  constructor(public code: PasskeyErrorCode) {
    super(MESSAGES[code]);
    this.name = 'PasskeyError';
  }
}

export interface NewPasskey {
  credentialId: Uint8Array;
  publicKey: Uint8Array; // 0x04 || x || y
}

export interface Assertion {
  credentialId: Uint8Array;
  authenticatorData: Uint8Array;
  clientDataJSON: Uint8Array;
  signature: Uint8Array; // r || s with a low s, as the network requires
  userHandle: Uint8Array | null;
}

export function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export const sameBytes = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((v, i) => v === b[i]);

// The site a passkey belongs to. getpacta.app and www.getpacta.app share their
// passkeys; a preview or a local copy has its own.
export function rpIdFor(host: string): string {
  return host === 'getpacta.app' || host.endsWith('.getpacta.app') ? 'getpacta.app' : host;
}

export function passkeysSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.PublicKeyCredential === 'function' && !!navigator.credentials;
}

// Browsers return the signature as ASN.1 DER, and often with a high s.
export function toCompactLowS(der: Uint8Array): Uint8Array {
  return p256.Signature.fromDER(der).normalizeS().toCompactRawBytes();
}

// What the authenticator signed: authenticatorData || sha256(clientDataJSON).
export async function signedDigest(a: Pick<Assertion, 'authenticatorData' | 'clientDataJSON'>): Promise<Uint8Array> {
  const client = new Uint8Array(await crypto.subtle.digest('SHA-256', a.clientDataJSON as BufferSource));
  const signed = new Uint8Array(a.authenticatorData.length + client.length);
  signed.set(a.authenticatorData);
  signed.set(client, a.authenticatorData.length);
  return new Uint8Array(await crypto.subtle.digest('SHA-256', signed));
}

export async function assertionMatches(a: Assertion, publicKey: Uint8Array): Promise<boolean> {
  try {
    return p256.verify(a.signature, await signedDigest(a), publicKey);
  } catch {
    return false;
  }
}

function asPasskeyError(e: unknown): PasskeyError {
  const name = e instanceof Error ? e.name : '';
  if (e instanceof PasskeyError) return e;
  if (name === 'NotAllowedError' || name === 'AbortError') return new PasskeyError('closed');
  if (name === 'InvalidStateError') return new PasskeyError('exists');
  if (name === 'NotSupportedError' || name === 'ConstraintError') return new PasskeyError('unsupported');
  return new PasskeyError('failed');
}

export async function createPasskey(p: {
  userHandle: Uint8Array;
  label: string; // shown in the device's own passkey list
  exclude?: Uint8Array[]; // passkeys the wallet already has
  thisDevice?: boolean; // the first passkey: fingerprint, face or PIN on this device
}): Promise<NewPasskey> {
  if (!passkeysSupported()) throw new PasskeyError('unsupported');
  try {
    const cred = (await navigator.credentials.create({
      publicKey: {
        rp: { id: rpIdFor(window.location.hostname), name: 'PACTA' },
        user: { id: p.userHandle as BufferSource, name: p.label, displayName: p.label },
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }], // ES256, the only one the wallet accepts
        excludeCredentials: (p.exclude ?? []).map((id) => ({ type: 'public-key' as const, id: id as BufferSource })),
        authenticatorSelection: {
          ...(p.thisDevice ? { authenticatorAttachment: 'platform' as const } : {}),
          residentKey: 'required',
          requireResidentKey: true,
          userVerification: 'required',
        },
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;
    if (!cred) throw new PasskeyError('closed');
    const res = cred.response as AuthenticatorAttestationResponse;
    const spki = res.getPublicKey?.();
    if (!spki || res.getPublicKeyAlgorithm() !== -7) throw new PasskeyError('unsupported');
    // A P-256 key in SPKI form always ends with the 65-byte point.
    const publicKey = new Uint8Array(spki).slice(-65);
    p256.ProjectivePoint.fromHex(publicKey).assertValidity();
    return { credentialId: new Uint8Array(cred.rawId), publicKey };
  } catch (e) {
    throw asPasskeyError(e);
  }
}

// Ask a passkey to sign `challenge`. With no `allow` list the device offers every
// PACTA passkey it has.
export async function signWithPasskey(challenge: Uint8Array, allow: Uint8Array[] = []): Promise<Assertion> {
  if (!passkeysSupported()) throw new PasskeyError('unsupported');
  try {
    const cred = (await navigator.credentials.get({
      publicKey: {
        rpId: rpIdFor(window.location.hostname),
        challenge: challenge as BufferSource,
        allowCredentials: allow.map((id) => ({ type: 'public-key' as const, id: id as BufferSource })),
        userVerification: 'required',
      },
    })) as PublicKeyCredential | null;
    if (!cred) throw new PasskeyError('closed');
    const res = cred.response as AuthenticatorAssertionResponse;
    return {
      credentialId: new Uint8Array(cred.rawId),
      authenticatorData: new Uint8Array(res.authenticatorData),
      clientDataJSON: new Uint8Array(res.clientDataJSON),
      signature: toCompactLowS(new Uint8Array(res.signature)),
      userHandle: res.userHandle ? new Uint8Array(res.userHandle) : null,
    };
  } catch (e) {
    throw asPasskeyError(e);
  }
}
