import { createHash, generateKeyPairSync, randomBytes, sign, type KeyObject } from 'node:crypto';
import { vi } from 'vitest';
import { toBase64Url } from './webauthn';

// A software authenticator for tests: it answers navigator.credentials the way a
// browser does (DER signatures, high or low s, the same clientDataJSON layout).
// Test-only: imported from *.test.ts files, never from the app.

interface Stored {
  id: Uint8Array;
  userHandle: Uint8Array;
  key: KeyObject;
  spki: Buffer;
  publicKey: Uint8Array;
  device: number;
}

const named = (name: string) => Object.assign(new Error(name), { name });

export function fakeAuthenticator(host = 'www.getpacta.app') {
  const passkeys: Stored[] = [];
  const prompts: ('create' | 'get')[] = [];
  // New passkeys go to `device`; signing may use any of them, like a phone next to a laptop.
  const state = { closeNext: false, choose: 0, device: 1 };
  const buf = (b: BufferSource) => new Uint8Array(b as ArrayBuffer).slice();

  const credentials = {
    async create({ publicKey: o }: { publicKey: PublicKeyCredentialCreationOptions }) {
      prompts.push('create');
      if (state.closeNext) return ((state.closeNext = false), Promise.reject(named('NotAllowedError')));
      if (o.excludeCredentials?.some((c) => passkeys.some((p) => p.device === state.device && toBase64Url(p.id) === toBase64Url(buf(c.id))))) throw named('InvalidStateError');
      const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
      const spki = publicKey.export({ type: 'spki', format: 'der' });
      const p: Stored = { id: new Uint8Array(randomBytes(20)), userHandle: buf(o.user.id), key: privateKey, spki, publicKey: new Uint8Array(spki.subarray(-65)), device: state.device };
      passkeys.push(p);
      return { rawId: p.id.buffer, response: { getPublicKey: () => new Uint8Array(spki).buffer, getPublicKeyAlgorithm: () => -7 } };
    },
    async get({ publicKey: o }: { publicKey: PublicKeyCredentialRequestOptions }) {
      prompts.push('get');
      if (state.closeNext) return ((state.closeNext = false), Promise.reject(named('NotAllowedError')));
      const allowed = (o.allowCredentials ?? []).map((c) => toBase64Url(buf(c.id)));
      const usable = passkeys.filter((p) => !allowed.length || allowed.includes(toBase64Url(p.id)));
      const p = usable[Math.min(state.choose, usable.length - 1)];
      if (!p) throw named('NotAllowedError');
      const clientDataJSON = Buffer.from(
        `{"type":"webauthn.get","challenge":"${toBase64Url(buf(o.challenge))}","origin":"https://${host}","crossOrigin":false}`,
      );
      const authenticatorData = Buffer.concat([createHash('sha256').update(o.rpId!).digest(), Buffer.from([0x1d, 0, 0, 0, 0])]);
      const signature = sign('sha256', Buffer.concat([authenticatorData, createHash('sha256').update(clientDataJSON).digest()]), p.key);
      const ab = (b: Uint8Array) => new Uint8Array(b).buffer;
      return {
        rawId: p.id.buffer,
        response: { authenticatorData: ab(authenticatorData), clientDataJSON: ab(clientDataJSON), signature: ab(signature), userHandle: ab(p.userHandle) },
      };
    },
  };

  const storage = new Map<string, string>();
  vi.stubGlobal('window', { PublicKeyCredential: function () {}, location: { hostname: host } });
  vi.stubGlobal('navigator', { credentials });
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
    removeItem: (k: string) => void storage.delete(k),
  });
  return { passkeys, prompts, state, storage };
}
