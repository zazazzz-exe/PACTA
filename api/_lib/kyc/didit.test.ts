import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { createHmac } from 'crypto';
import { diditProvider } from './didit';

const SECRET = 'test-didit-webhook-secret';
beforeAll(() => {
  process.env.DIDIT_WEBHOOK_SECRET = SECRET;
});

const hmacHex = (msg: string) => createHmac('sha256', SECRET).update(msg, 'utf8').digest('hex');
const nowTs = () => Math.floor(Date.now() / 1000);

function webhook(status: string, extraHeaders: Record<string, string> = {}, ts = nowTs()) {
  const body = {
    webhook_type: 'status.updated',
    timestamp: ts,
    session_id: 'sess_123',
    status,
    vendor_data: 'GABC',
  };
  const raw = JSON.stringify(body);
  return {
    headers: { 'x-timestamp': String(ts), 'x-signature': hmacHex(raw), ...extraHeaders },
    rawBody: raw,
  };
}

describe('diditProvider', () => {
  it('is a hosted provider (capture = false)', () => {
    expect(diditProvider.capture).toBe(false);
  });

  it('accepts a valid raw signature and maps Approved -> verified', async () => {
    const r = await diditProvider.parseWebhook(webhook('Approved'));
    expect(r.providerRef).toBe('sess_123');
    expect(r.outcome).toBe('verified');
  });

  it('maps Declined -> rejected', async () => {
    expect((await diditProvider.parseWebhook(webhook('Declined'))).outcome).toBe('rejected');
  });

  it('maps In Review -> pending', async () => {
    expect((await diditProvider.parseWebhook(webhook('In Review'))).outcome).toBe('pending');
  });

  it('accepts the X-Signature-Simple fallback', async () => {
    const ts = nowTs();
    const body = { webhook_type: 'status.updated', timestamp: ts, session_id: 'sess_9', status: 'Approved' };
    const raw = JSON.stringify(body);
    const simple = hmacHex(`${ts}:sess_9:Approved:status.updated`);
    const r = await diditProvider.parseWebhook({
      headers: { 'x-timestamp': String(ts), 'x-signature-simple': simple },
      rawBody: raw,
    });
    expect(r.outcome).toBe('verified');
  });

  it('rejects a bad signature', async () => {
    await expect(
      diditProvider.parseWebhook(webhook('Approved', { 'x-signature': 'deadbeef' })),
    ).rejects.toThrow();
  });

  it('rejects a stale timestamp', async () => {
    await expect(diditProvider.parseWebhook(webhook('Approved', {}, nowTs() - 1000))).rejects.toThrow();
  });

  it('ignores a forged X-Timestamp header: a stale signed body is still rejected', async () => {
    // Captured old delivery, replayed with the unsigned header bumped to "now".
    const old = webhook('Approved', {}, nowTs() - 3600);
    old.headers['x-timestamp'] = String(nowTs());
    await expect(diditProvider.parseWebhook(old)).rejects.toThrow('stale_webhook');
  });

  it('uses the signed body timestamp even without an X-Timestamp header', async () => {
    const w = webhook('Approved');
    delete (w.headers as Record<string, string>)['x-timestamp'];
    const r = await diditProvider.parseWebhook(w);
    expect(r.outcome).toBe('verified');
  });

  it('rejects a body with a missing or non-numeric timestamp', async () => {
    const body = { webhook_type: 'status.updated', session_id: 'sess_123', status: 'Approved', timestamp: 'soon' };
    const raw = JSON.stringify(body);
    await expect(
      diditProvider.parseWebhook({ headers: { 'x-signature': hmacHex(raw) }, rawBody: raw }),
    ).rejects.toThrow('stale_webhook');
  });

  it('returns a stable webhookId per signed delivery', async () => {
    const ts = nowTs();
    const a = await diditProvider.parseWebhook(webhook('Approved', {}, ts));
    const b = await diditProvider.parseWebhook(webhook('Approved', {}, ts));
    const c = await diditProvider.parseWebhook(webhook('Declined', {}, ts));
    expect(a.webhookId).toMatch(/^[0-9a-f]{64}$/);
    expect(b.webhookId).toBe(a.webhookId); // a repeat is recognizable
    expect(c.webhookId).not.toBe(a.webhookId); // a new status is a new delivery
  });
});

describe('diditProvider API calls', () => {
  const reply = (status: number, body: unknown) =>
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })));

  beforeAll(() => {
    process.env.DIDIT_API_KEY = 'test-key';
    process.env.DIDIT_WORKFLOW_ID = 'test-workflow';
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.VERCEL_ENV;
  });

  it('names an empty credit balance in the error, without the provider text', async () => {
    reply(400, { detail: "You don't have enough credits to perform this request." });
    await expect(diditProvider.startVerification({ walletAddress: 'G' })).rejects.toThrow(/^didit_session_400:no_credits$/);
  });

  it('names a wrong workflow id', async () => {
    reply(400, { workflow_id: ['Invalid workflow_id.'] });
    await expect(diditProvider.startVerification({ walletAddress: 'G' })).rejects.toThrow(/^didit_session_400:workflow_id$/);
  });

  it('keeps a bare status code for anything else', async () => {
    reply(401, { detail: 'nope' });
    await expect(diditProvider.startVerification({ walletAddress: 'G' })).rejects.toThrow(/^didit_session_401$/);
  });

  it.each([
    ['In Review', 'pending', 'in_review'],
    ['In Progress', 'pending', 'not_finished'],
    ['Not Started', 'pending', 'not_finished'],
    ['Abandoned', 'pending', 'not_finished'],
    ['Declined', 'rejected', 'declined'],
    ['Expired', 'rejected', 'session_expired'],
    ['Approved', 'verified', undefined],
    ['APPROVED', 'verified', undefined],
  ])('reads a %s decision as %s (%s)', async (status, outcome, reasonCode) => {
    reply(200, { status, environment: 'live' });
    const r = await diditProvider.getResult('s');
    expect([r.outcome, r.reasonCode]).toEqual([outcome, reasonCode]);
  });

  it('never accepts a sandbox decision in production', async () => {
    reply(200, { status: 'Approved', environment: 'sandbox' });
    expect((await diditProvider.getResult('s')).outcome).toBe('verified'); // previews and dev
    process.env.VERCEL_ENV = 'production';
    await expect(diditProvider.getResult('s')).rejects.toThrow('didit_sandbox_in_production');
  });
});
