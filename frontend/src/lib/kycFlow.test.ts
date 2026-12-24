import { describe, it, expect, vi, afterEach } from 'vitest';
import { pollResult, POLL_DELAYS_MS, type KycResult } from './kycPoll';
import { pendingMessage, rejectedMessage } from './kycCopy';
import { isVerificationReturn, parseHash } from './router';

// kycClient pulls in the wallet kit, which only loads in a browser.
vi.mock('./wallet', () => ({}));
const { fetchKycStatus, refreshFromProvider } = await import('./kycClient');

afterEach(() => vi.unstubAllGlobals());

const pending: KycResult = { kycStatus: 'pending', reason: 'in_review' };
const verified: KycResult = { kycStatus: 'verified', reason: null };
const sleep = async () => {};

describe('pollResult', () => {
  it('keeps asking until there is a final answer, then stops', async () => {
    const read = vi.fn().mockResolvedValueOnce(pending).mockResolvedValueOnce(pending).mockResolvedValue(verified);
    expect(await pollResult(read, { sleep })).toEqual(verified);
    expect(read).toHaveBeenCalledTimes(3);
  });
  it('gives up after a short while and reports it is still pending', async () => {
    const read = vi.fn().mockResolvedValue(pending);
    expect(await pollResult(read, { sleep })).toEqual(pending);
    expect(read).toHaveBeenCalledTimes(POLL_DELAYS_MS.length);
    expect(POLL_DELAYS_MS.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(30_000);
  });
  it('survives a failed request in between', async () => {
    const read = vi.fn().mockRejectedValueOnce(new Error('/api/kyc-refresh 500')).mockResolvedValue(verified);
    expect(await pollResult(read, { sleep })).toEqual(verified);
  });
  it('stops at once when signed out, and reports a total failure', async () => {
    const out = vi.fn().mockRejectedValue(new Error('/api/kyc-refresh 401'));
    await expect(pollResult(out, { sleep })).rejects.toThrow('401');
    expect(out).toHaveBeenCalledOnce();
    await expect(pollResult(vi.fn().mockRejectedValue(new Error('/api/kyc-refresh 500')), { sleep })).rejects.toThrow('500');
  });
  it('stops when the page is left', async () => {
    const read = vi.fn().mockResolvedValue(pending);
    await expect(pollResult(read, { sleep, cancelled: () => true })).rejects.toThrow('cancelled');
    expect(read).not.toHaveBeenCalled();
  });
});

describe('coming back from the provider', () => {
  it.each([
    ['?verificationSessionId=1&status=Approved', '#/verify'],
    ['', '#/verify?verificationSessionId=1&status=Approved'],
    ['?verificationSessionId=1&status=Approved', ''],
  ])('opens the verify page for search %j and hash %j', (search, hash) => {
    vi.stubGlobal('window', { location: { search, hash } });
    expect(parseHash()).toEqual({ name: 'verify' });
    expect(isVerificationReturn()).toBe(true);
  });
  it('does not affect other pages', () => {
    vi.stubGlobal('window', { location: { search: '', hash: '' } });
    expect(parseHash()).toEqual({ name: 'landing' });
    vi.stubGlobal('window', { location: { search: '?verificationSessionId=1', hash: '#/home' } });
    expect(parseHash()).toEqual({ name: 'home' });
  });
});

describe('erased identities', () => {
  it('read as unverified, so the verify prompt can be shown', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ kycStatus: 'erased' })));
    expect((await fetchKycStatus()).kycStatus).toBe('unverified');
    expect(await refreshFromProvider()).toEqual({ kycStatus: 'unverified', reason: null });
  });
});

describe('result messages', () => {
  it('explains each reason in plain words, with a fallback', () => {
    expect(rejectedMessage('id_already_used').body).toMatch(/another wallet/);
    expect(rejectedMessage('session_expired').title).toMatch(/expired/);
    expect(rejectedMessage(null).title).toBe('Verification did not pass');
    expect(pendingMessage('not_finished').title).toMatch(/not finished/);
    expect(pendingMessage(null).title).toBe('Verification under review');
  });
  it('uses no em-dashes and shows no codes', () => {
    for (const r of ['id_already_used', 'session_expired', 'document_expired', 'declined', 'not_finished', 'in_review', null]) {
      for (const m of [rejectedMessage(r), pendingMessage(r)]) expect(`${m.title} ${m.body}`).not.toMatch(/[\u2014_]/);
    }
  });
});
