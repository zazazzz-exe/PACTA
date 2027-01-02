import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fakeSupabase, type FakeDb } from '../_lib/testing/fakeSupabase';
import { issueSessionToken } from '../_lib/session';

let fake: FakeDb;
vi.mock('../_lib/db', () => ({ db: () => fake }));

const refresh = (await import('../_kyc/refresh')).handler;
const status = (await import('../_kyc/status')).handler;
const start = (await import('../_kyc/start-verification')).handler;
const submit = (await import('../_kyc/submit-media')).handler;

const WALLET = 'G' + 'A'.repeat(55);
const call = (h: (r: Request) => Promise<Response>, method = 'POST', body?: unknown) =>
  h(
    new Request('https://www.pacta.test/api/kyc', {
      method,
      headers: { cookie: `pacta_sess=${issueSessionToken(WALLET)}` },
      body: body ? JSON.stringify(body) : undefined,
    }),
  );
const didit = vi.fn();
const replies = (body: unknown, code = 200) =>
  didit.mockImplementation(async () => new Response(JSON.stringify(body), { status: code }));
const profile = () => fake.tables.kyc_profile[0];

beforeEach(() => {
  Object.assign(process.env, {
    SESSION_JWT_SECRET: 'test-session-secret',
    KYC_HASH_SECRET: 'test-hash-secret',
    KYC_PROVIDER: 'didit',
    DIDIT_API_KEY: 'k',
    DIDIT_WORKFLOW_ID: 'w',
    APP_URL: 'https://www.pacta.test/',
  });
  fake = fakeSupabase({ unique: { kyc_profile: 'gov_id_hash' } });
  fake.tables.kyc_profile = [{ wallet_address: WALLET, identity_id: 'i', provider_ref: 's1', status: 'pending' }];
  didit.mockReset();
  vi.stubGlobal('fetch', didit);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.KYC_PROVIDER;
  delete process.env.APP_URL;
});

describe('POST /api/kyc-refresh', () => {
  it('verifies the user from the decision when the webhook was lost', async () => {
    replies({ status: 'Approved', environment: 'live' });
    expect(await (await call(refresh)).json()).toEqual({ kycStatus: 'verified', reason: null });
    expect(profile().status).toBe('verified');
  });

  it('reports why it is still pending, without filling the audit log on every poll', async () => {
    replies({ status: 'In Review' });
    expect(await (await call(refresh)).json()).toEqual({ kycStatus: 'pending', reason: 'in_review' });
    await call(refresh);
    expect(fake.tables.kyc_event ?? []).toHaveLength(0);
  });

  it('does not ask the provider again once verified', async () => {
    profile().status = 'verified';
    expect((await (await call(refresh)).json()).kycStatus).toBe('verified');
    expect(didit).not.toHaveBeenCalled();
  });

  it('never reports a leftover sandbox verification as verified in production', async () => {
    Object.assign(profile(), { status: 'verified', provider: 'mock' });
    process.env.VERCEL_ENV = 'production';
    try {
      expect((await (await call(refresh)).json()).kycStatus).toBe('unverified');
    } finally {
      delete process.env.VERCEL_ENV;
    }
  });
});

describe('GET /api/kyc-status', () => {
  it('explains a rejection after the page is reopened', async () => {
    replies({ status: 'Declined' });
    await call(refresh);
    expect(await (await call(status, 'GET')).json()).toMatchObject({ kycStatus: 'rejected', reason: 'declined' });
  });
});

describe('POST /api/kyc-start-verification', () => {
  const consent = { consent: { version: 'dpa-2026-01', accepted: true } };

  it('answers 503 when the provider refuses, and leaves the user free to retry', async () => {
    profile().status = 'unverified';
    replies({ detail: "You don't have enough credits" }, 400);
    const res = await call(start, 'POST', consent);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'verification_unavailable' });
    expect(profile().status).toBe('unverified');
    expect(console.error).toHaveBeenCalledWith('[kyc-start-verification] didit_session_400:no_credits');
  });

  it('sends the user back to the verify page without a double slash', async () => {
    replies({ session_id: 's2', url: 'https://verify.didit.me/s2' });
    expect((await call(start, 'POST', consent)).status).toBe(200);
    expect(JSON.parse(didit.mock.calls[0][1].body).callback).toBe('https://www.pacta.test/#/verify');
  });
});

describe('the testnet auto-approve switch in production', () => {
  const consent = { consent: { version: 'dpa-2026-01', accepted: true }, docType: 'passport', country: 'PH' };
  beforeEach(() => {
    process.env.VERCEL_ENV = 'production';
    process.env.KYC_TESTNET_AUTO_APPROVE = 'true';
  });
  afterEach(() => {
    delete process.env.VERCEL_ENV;
    delete process.env.KYC_TESTNET_AUTO_APPROVE;
  });

  it('approves without asking Didit, and stops counting once the switch is off', async () => {
    const { providerRef } = await (await call(start, 'POST', consent)).json();
    const res = await submit(
      new Request(`https://www.pacta.test/api/kyc?ref=${providerRef}`, {
        method: 'POST',
        headers: { cookie: `pacta_sess=${issueSessionToken(WALLET)}` },
        body: 'x',
      }),
    );
    expect(await res.json()).toEqual({ status: 'verified' });
    expect(didit).not.toHaveBeenCalled();
    expect(profile().provider).toBe('mock');
    expect((await (await call(status, 'GET')).json()).kycStatus).toBe('verified');

    delete process.env.KYC_TESTNET_AUTO_APPROVE;
    expect((await (await call(status, 'GET')).json()).kycStatus).toBe('unverified');
  });

  it('never turns an unfinished Didit session into a pass', async () => {
    profile().provider = 'didit';
    expect(await (await call(refresh)).json()).toEqual({ kycStatus: 'pending', reason: 'not_finished' });
    expect(profile()).toMatchObject({ status: 'pending', provider: 'didit' });
  });
});
