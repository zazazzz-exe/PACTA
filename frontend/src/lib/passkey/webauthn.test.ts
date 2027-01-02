import { afterEach, describe, expect, it, vi } from 'vitest';
import { p256 } from '@noble/curves/p256';
import { createPasskey, fromBase64Url, rpIdFor, signWithPasskey, toBase64Url, toCompactLowS, assertionMatches } from './webauthn';
import { fakeAuthenticator } from './testing';

afterEach(() => vi.unstubAllGlobals());

describe('passkey prompts', () => {
  it('creates a P-256 passkey and signs with it', async () => {
    const dev = fakeAuthenticator();
    const p = await createPasskey({ userHandle: new Uint8Array([0, 1, 2]), label: 'x', thisDevice: true });
    expect(p.publicKey).toEqual(dev.passkeys[0].publicKey);
    const a = await signWithPasskey(new Uint8Array(32), [p.credentialId]);
    expect(a.credentialId).toEqual(p.credentialId);
    expect(await assertionMatches(a, p.publicKey)).toBe(true);
    expect(await assertionMatches({ ...a, clientDataJSON: new Uint8Array([1]) }, p.publicKey)).toBe(false);
  });
  it('explains a closed prompt, a repeated device and a missing feature', async () => {
    const dev = fakeAuthenticator();
    dev.state.closeNext = true;
    await expect(createPasskey({ userHandle: new Uint8Array(1), label: 'x' })).rejects.toMatchObject({ code: 'closed' });
    const p = await createPasskey({ userHandle: new Uint8Array(1), label: 'x' });
    await expect(createPasskey({ userHandle: new Uint8Array(1), label: 'x', exclude: [p.credentialId] })).rejects.toMatchObject({ code: 'exists' });
    vi.stubGlobal('window', { location: { hostname: 'x' } });
    await expect(signWithPasskey(new Uint8Array(32))).rejects.toMatchObject({ code: 'unsupported' });
  });
});

describe('formats', () => {
  it('always gives the network a low s', async () => {
    fakeAuthenticator();
    const p = await createPasskey({ userHandle: new Uint8Array(1), label: 'x' });
    const half = p256.CURVE.n / 2n;
    for (let i = 0; i < 20; i++) {
      const { signature } = await signWithPasskey(new Uint8Array(32).fill(i), [p.credentialId]);
      expect(signature).toHaveLength(64);
      expect(p256.Signature.fromCompact(signature).s <= half).toBe(true);
    }
  });
  it('turns a high s into the matching low one', () => {
    const key = p256.utils.randomPrivateKey();
    const low = p256.sign(new Uint8Array(32).fill(7), key, { lowS: true });
    const high = new p256.Signature(low.r, p256.CURVE.n - low.s);
    expect(toCompactLowS(high.toDERRawBytes())).toEqual(low.toCompactRawBytes());
  });
  it('round-trips base64url', () => {
    const b = new Uint8Array([251, 255, 0, 62, 63]);
    expect(toBase64Url(b)).not.toMatch(/[+/=]/);
    expect(fromBase64Url(toBase64Url(b))).toEqual(b);
  });
  it('shares passkeys between getpacta.app and www, and with nobody else', () => {
    expect(rpIdFor('www.getpacta.app')).toBe('getpacta.app');
    expect(rpIdFor('getpacta.app')).toBe('getpacta.app');
    expect(rpIdFor('pacta-git-x.vercel.app')).toBe('pacta-git-x.vercel.app');
    expect(rpIdFor('notgetpacta.app')).toBe('notgetpacta.app');
    expect(rpIdFor('localhost')).toBe('localhost');
  });
});
