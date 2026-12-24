import type { KycStatus } from './kycClient';

// Ask the provider for the result a few times, so a lost or slow webhook never
// leaves a user stuck. Stops as soon as there is a final answer.

export interface KycResult {
  kycStatus: KycStatus;
  reason: string | null;
}

// Waits before each attempt, in ms: about 20 seconds in total plus the requests.
export const POLL_DELAYS_MS = [0, 2000, 3000, 4000, 5000, 6000];

export async function pollResult(
  read: () => Promise<KycResult>,
  opts: { delays?: number[]; cancelled?: () => boolean; sleep?: (ms: number) => Promise<void> } = {},
): Promise<KycResult> {
  const delays = opts.delays ?? POLL_DELAYS_MS;
  const sleep = opts.sleep ?? ((ms) => new Promise<void>((r) => setTimeout(r, ms)));
  let last: KycResult | null = null;
  let error: unknown = null;
  for (const ms of delays) {
    if (ms) await sleep(ms);
    if (opts.cancelled?.()) break;
    try {
      last = await read();
      if (last.kycStatus !== 'pending') return last;
    } catch (e) {
      error = e;
      // Signed out: asking again cannot help.
      if (e instanceof Error && / 401$/.test(e.message)) throw e;
    }
  }
  if (last) return last;
  throw error ?? new Error('cancelled');
}
