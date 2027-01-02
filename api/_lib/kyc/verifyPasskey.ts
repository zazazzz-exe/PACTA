import { createHash, createPublicKey, verify } from 'crypto';
import { walletSigners } from '../passkeyWallet.js';
import { isProduction } from './index.js';

// Prove that the caller controls a passkey wallet (docs/kyc.md). The wallet is a
// contract with no key of its own, so one of its passkeys signs the same single-use
// challenge external wallets sign, and the network says which passkeys it has.

export interface PasskeyProof {
  credentialId: string;
  authenticatorData: string;
  clientDataJSON: string;
  signature: string; // r || s
}

export type PasskeyReason =
  | 'malformed'
  | 'wrong_type'
  | 'wrong_challenge'
  | 'wrong_origin'
  | 'wrong_site'
  | 'not_verified_by_user'
  | 'not_a_pacta_wallet'
  | 'not_a_signer'
  | 'bad_signature';

type Env = Record<string, string | undefined>;

// The pages that may ask for this signature. Production accepts only the live site. A
// preview accepts its own address, and only local development accepts localhost.
export function originAllowed(origin: string, env: Env = process.env): boolean {
  if (isProduction(env)) return origin === 'https://getpacta.app' || origin === 'https://www.getpacta.app';
  if (env.VERCEL_ENV === 'preview') {
    return [env.VERCEL_URL, env.VERCEL_BRANCH_URL].some((host) => !!host && origin === `https://${host}`);
  }
  return /^http:\/\/localhost(:\d{1,5})?$/.test(origin);
}

// Same rule as the app (frontend/src/lib/passkey/webauthn.ts, rpIdFor).
const rpIdFor = (host: string) => (host === 'getpacta.app' || host.endsWith('.getpacta.app') ? 'getpacta.app' : host);

const sha256 = (b: Buffer) => createHash('sha256').update(b).digest();

const MAX = { credentialId: 1366, authenticatorData: 2048, clientDataJSON: 4096, signature: 86 };

export function parsePasskeyProof(v: unknown): PasskeyProof | null {
  if (typeof v !== 'object' || v === null) return null;
  const p = v as Record<string, unknown>;
  for (const [k, max] of Object.entries(MAX)) {
    const s = p[k];
    if (typeof s !== 'string' || !s || s.length > max || !/^[A-Za-z0-9_-]+$/.test(s)) return null;
  }
  return p as unknown as PasskeyProof;
}

export async function verifyPasskeyProof(
  address: string,
  challenge: string,
  proof: PasskeyProof,
  env: Env = process.env,
): Promise<{ ok: true } | { ok: false; reason: PasskeyReason }> {
  const fail = (reason: PasskeyReason) => ({ ok: false as const, reason });
  const bytes = (s: string) => Buffer.from(s, 'base64url');
  const clientData = bytes(proof.clientDataJSON);
  const authData = bytes(proof.authenticatorData);
  const signature = bytes(proof.signature);
  const credentialId = bytes(proof.credentialId);

  let client: { type?: unknown; challenge?: unknown; origin?: unknown; crossOrigin?: unknown };
  try {
    client = JSON.parse(clientData.toString('utf8'));
  } catch {
    return fail('malformed');
  }
  if (typeof client !== 'object' || client === null || typeof client.origin !== 'string') return fail('malformed');
  if (authData.length < 37 || signature.length !== 64) return fail('malformed');

  if (client.type !== 'webauthn.get') return fail('wrong_type');
  if (client.challenge !== Buffer.from(challenge, 'utf8').toString('base64url')) return fail('wrong_challenge');
  // A page inside someone else's frame must not be able to collect this.
  if (!originAllowed(client.origin, env) || client.crossOrigin === true) return fail('wrong_origin');
  const rpId = rpIdFor(new URL(client.origin).hostname);
  if (!authData.subarray(0, 32).equals(sha256(Buffer.from(rpId, 'utf8')))) return fail('wrong_site');
  const USER_PRESENT = 0x01;
  const USER_VERIFIED = 0x04;
  if ((authData[32] & USER_PRESENT) === 0 || (authData[32] & USER_VERIFIED) === 0) return fail('not_verified_by_user');

  const signers = await walletSigners(address);
  if (!signers) return fail('not_a_pacta_wallet');
  const signer = signers.find((s) => s.credentialId.equals(credentialId));
  if (!signer) return fail('not_a_signer');

  try {
    const key = createPublicKey({
      format: 'jwk',
      key: {
        kty: 'EC',
        crv: 'P-256',
        x: signer.publicKey.subarray(1, 33).toString('base64url'),
        y: signer.publicKey.subarray(33, 65).toString('base64url'),
      },
    });
    const signed = Buffer.concat([authData, sha256(clientData)]);
    if (verify('sha256', signed, { key, dsaEncoding: 'ieee-p1363' }, signature)) return { ok: true };
  } catch {
    /* not a usable key: treated as a bad signature */
  }
  return fail('bad_signature');
}
