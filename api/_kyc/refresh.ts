import { db } from '../_lib/db.js';
import { json, logError } from '../_lib/http.js';
import { readSession } from '../_lib/session.js';
import { getProvider, kycUnavailable } from '../_lib/kyc/index.js';
import { applyOutcome } from '../_lib/kyc/apply.js';
import { effectiveRow } from '../_lib/kyc/identity.js';

// Pull the latest decision for the wallet's in-flight session and apply it.
// Used when the user returns from a hosted provider (Didit), so status resolves
// even if the webhook is delayed or not configured. The app polls this for a short
// while. `reason` is a PII-free code explaining a pending or rejected status.
// Session-authed.

export async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const unavailable = kycUnavailable();
  if (unavailable) return unavailable;

  const address = readSession(req);
  if (!address) return json({ error: 'unauthorized' }, 401);

  try {
    const supa = db();
    const { data, error } = await supa
      .from('kyc_profile')
      .select('provider_ref, provider, status')
      .eq('wallet_address', address)
      .maybeSingle();
    if (error) throw error;
    if (!data) return json({ kycStatus: 'unverified', reason: null });

    // Nothing to ask: no session, already verified, or a session that belongs to
    // another provider (a sandbox row never counts in production). That last one can
    // no longer finish here, so the app offers to start again.
    const provider = getProvider();
    const { status } = effectiveRow(data);
    const otherProvider = !!data.provider && data.provider !== provider.id;
    if (!data.provider_ref || status === 'verified' || otherProvider) {
      return json({ kycStatus: status, reason: otherProvider && status === 'pending' ? 'not_finished' : null });
    }

    const result = await provider.getResult(data.provider_ref);
    // Still pending: nothing to store, and polling must not fill the audit log.
    if (result.outcome === 'pending' && data.status === 'pending') {
      return json({ kycStatus: 'pending', reason: result.reasonCode ?? null });
    }
    const applied = await applyOutcome(supa, provider, address, data.provider_ref, result.outcome, result);
    return json({ kycStatus: applied.outcome, reason: applied.reason ?? null });
  } catch (e) {
    logError('kyc-refresh', e);
    return json({ error: 'server_error' }, 500);
  }
}

export default { fetch: handler };
