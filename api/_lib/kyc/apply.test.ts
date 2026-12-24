import { describe, it, expect, beforeEach } from 'vitest';
import { fakeSupabase, type FakeDb } from '../testing/fakeSupabase';
import { applyOutcome } from './apply';
import type { KycProvider, ProviderResult } from './types';

const A = 'G' + 'A'.repeat(55);
const B = 'G' + 'B'.repeat(55);
let fake: FakeDb;
let decision: ProviderResult;
const provider = { id: 'didit', getResult: async () => decision } as unknown as KycProvider;
const apply = (...rest: [ProviderResult['outcome'], ProviderResult?]) =>
  applyOutcome(fake as never, provider, A, 'ref_a', ...rest);
const row = (w = A) => fake.tables.kyc_profile.find((r) => r.wallet_address === w)!;

beforeEach(() => {
  process.env.KYC_HASH_SECRET = 'test-hash-secret';
  fake = fakeSupabase({ unique: { kyc_profile: 'gov_id_hash' } });
  fake.tables.kyc_profile = [
    { wallet_address: A, provider_ref: 'ref_a', status: 'pending' },
    { wallet_address: B, provider_ref: 'ref_b', status: 'pending' },
  ];
  decision = { providerRef: 'ref_a', outcome: 'verified', govIdNumber: 'P123', fullName: 'Juan Cruz' };
});

describe('applyOutcome', () => {
  it('stores a verified result with hashes only', async () => {
    expect(await apply('verified')).toEqual({ outcome: 'verified', reason: undefined });
    expect(row()).toMatchObject({ status: 'verified', masked_name: 'J** C**' });
    expect(JSON.stringify(fake.tables)).not.toMatch(/P123|Juan/);
  });

  it('rejects an ID that already verifies another wallet, and says why', async () => {
    await applyOutcome(fake as never, provider, B, 'ref_b', 'verified');
    expect(await apply('verified')).toEqual({ outcome: 'rejected', reason: 'id_already_used' });
    expect(row().status).toBe('rejected');
    expect(row().gov_id_hash).toBeUndefined();
    expect(row(B).status).toBe('verified');
    expect(fake.tables.kyc_event.at(-1)!.detail).toMatchObject({ outcome: 'rejected', reason: 'id_already_used' });
  });

  it('trusts the fetched decision over a webhook that claims verified', async () => {
    decision.outcome = 'rejected';
    expect((await apply('verified')).outcome).toBe('rejected');
    expect(row().status).toBe('rejected');
  });

  it('never lets a late pending result undo a verification', async () => {
    await apply('verified');
    await apply('pending', { providerRef: 'ref_a', outcome: 'pending' });
    expect(row().status).toBe('verified');
  });

  it('ignores a result for a session the user has already replaced', async () => {
    row().provider_ref = 'ref_newer';
    await apply('rejected');
    expect(row().status).toBe('pending');
  });

  it('throws when the database write fails, instead of reporting success', async () => {
    const broken = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }), update: () => ({ eq: () => ({ eq: async () => ({ error: { message: 'down', code: '500' } }) }) }) }) };
    await expect(applyOutcome(broken as never, provider, A, 'ref_a', 'verified')).rejects.toMatchObject({ message: 'down' });
  });
});
