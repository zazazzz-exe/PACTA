import type { SupabaseClient } from '@supabase/supabase-js';
import type { KycProvider, KycOutcome, ProviderResult } from './types.js';
import { hmacHex, maskName } from './hash.js';

export interface AppliedOutcome {
  outcome: KycOutcome;
  reason?: string; // PII-free code, also kept in the audit event
}

// Apply a provider outcome to the wallet's profile and return what was stored.
// On 'verified' it pulls the normalized result, derives keyed hashes + a masked
// name, persists ONLY those (the gov ID number and full name are used then
// dropped), and stamps first_verified_at once. Used by the submit, webhook and
// refresh endpoints.
//
// Every write is limited to the session it belongs to (provider_ref), so a late
// result for a session the user has replaced changes nothing. A database error
// throws: reporting success without storing it would leave the user stuck.
export async function applyOutcome(
  supa: SupabaseClient,
  provider: KycProvider,
  walletAddress: string,
  providerRef: string,
  outcome: KycOutcome,
  prefetched?: ProviderResult,
): Promise<AppliedOutcome> {
  let applied: AppliedOutcome = { outcome, reason: prefetched?.reasonCode };

  if (outcome === 'verified') {
    const [result, { data: existing }] = await Promise.all([
      prefetched ?? provider.getResult(providerRef),
      supa.from('kyc_profile').select('first_verified_at').eq('wallet_address', walletAddress).maybeSingle(),
    ]);
    // The fetched decision is the authority, not the notification about it.
    applied = { outcome: result.outcome, reason: result.reasonCode };
    if (result.outcome === 'verified') {
      const error = await storeVerified(supa, provider.id, walletAddress, providerRef, result, !existing?.first_verified_at);
      if (error?.code === '23505') {
        // The ID already verifies another wallet (unique gov_id_hash).
        applied = { outcome: 'rejected', reason: 'id_already_used' };
      } else if (error) throw error;
    }
  }

  if (applied.outcome !== 'verified') {
    let q = supa
      .from('kyc_profile')
      .update({ status: applied.outcome, status_updated_at: new Date().toISOString() })
      .eq('wallet_address', walletAddress)
      .eq('provider_ref', providerRef);
    // Results can arrive out of order: a late 'pending' never undoes a pass.
    if (applied.outcome === 'pending') q = q.neq('status', 'verified');
    const { error } = await q;
    if (error) throw error;
  }

  await supa.from('kyc_event').insert({
    wallet_address: walletAddress,
    event_type: 'provider_result',
    detail: { outcome: applied.outcome, providerRef, ...(applied.reason ? { reason: applied.reason } : {}) },
  });
  return applied;
}

async function storeVerified(
  supa: SupabaseClient,
  providerId: string,
  walletAddress: string,
  providerRef: string,
  result: ProviderResult,
  first: boolean,
): Promise<{ code?: string } | null> {
  const nowIso = new Date().toISOString();
  const update: Record<string, unknown> = {
    status: 'verified',
    provider: providerId,
    provider_ref: providerRef,
    status_updated_at: nowIso,
  };
  // Hosted providers (e.g. Didit) return doc metadata in the decision.
  if (result.docType) update.doc_type = result.docType;
  if (result.country) update.doc_country = result.country;
  if (result.docExpiry) update.doc_expiry = result.docExpiry;
  if (result.govIdNumber) update.gov_id_hash = hmacHex(result.govIdNumber);
  if (result.fullName) {
    update.name_hash = hmacHex(result.fullName);
    update.masked_name = maskName(result.fullName);
  }
  if (first) update.first_verified_at = nowIso;

  const { error } = await supa
    .from('kyc_profile')
    .update(update)
    .eq('wallet_address', walletAddress)
    .eq('provider_ref', providerRef);
  return error;
}
