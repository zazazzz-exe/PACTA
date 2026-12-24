// KYC configuration check. Reports which settings the KYC path needs and whether
// each one is set. It never prints a value, only "set" or "MISSING".
//
//   node scripts/kyc-doctor.ts                    check the current environment
//   node --env-file=.env scripts/kyc-doctor.ts    check a local env file
//   ... scripts/kyc-doctor.ts --didit             also ask Didit (read-only) about
//                                                 credits, workflow and webhooks
//
// Exits with 1 when something would stop a user from getting verified.

type Need = 'required' | 'optional';

const SETTINGS: [name: string, need: Need, why: string][] = [
  ['KYC_PROVIDER', 'required', 'must be "didit" in production; unset or "mock" answers 503'],
  ['DIDIT_API_KEY', 'required', 'creates sessions and reads decisions'],
  ['DIDIT_WORKFLOW_ID', 'required', 'which Didit workflow users go through'],
  ['DIDIT_WEBHOOK_SECRET', 'required', "must match the webhook destination's secret"],
  ['DIDIT_BASE_URL', 'optional', 'defaults to https://verification.didit.me'],
  ['APP_URL', 'optional', 'where Didit sends users back; defaults to the host they came from'],
  ['KYC_HASH_SECRET', 'required', 'keyed hashes for IDs, names and IPs'],
  ['SESSION_JWT_SECRET', 'required', 'signs the wallet session cookie'],
  ['SUPABASE_URL', 'required', 'KYC database'],
  ['SUPABASE_SERVICE_ROLE_KEY', 'required', 'KYC database (server only)'],
];

let problems = 0;
const ok = (msg: string) => console.log(`  ok       ${msg}`);
const bad = (msg: string) => {
  problems++;
  console.log(`  PROBLEM  ${msg}`);
};

const env = (name: string) => (process.env[name] ?? '').trim();

function checkSettings(): void {
  console.log('Settings');
  for (const [name, need, why] of SETTINGS) {
    if (env(name)) ok(`${name}: set`);
    else if (need === 'required') bad(`${name}: MISSING (${why})`);
    else console.log(`  -        ${name}: not set, optional (${why})`);
  }
  if (env('KYC_PROVIDER') && env('KYC_PROVIDER') !== 'didit') bad('KYC_PROVIDER is set, but not to "didit"');
}

async function checkHost(label: string, url: string): Promise<void> {
  try {
    const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(10_000) });
    if (res.status >= 300 && res.status < 400) bad(`${label} redirects to another address; use the final one`);
    else ok(`${label} answers without a redirect`);
  } catch {
    bad(`${label} could not be reached`);
  }
}

async function didit(path: string): Promise<any> {
  const base = env('DIDIT_BASE_URL') || 'https://verification.didit.me';
  const res = await fetch(`${base}/v3/${path}`, {
    headers: { 'x-api-key': env('DIDIT_API_KEY') },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function section(title: string, run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (e) {
    bad(`${title}: Didit check failed (${e instanceof Error ? e.message : 'unknown error'})`);
  }
}

async function checkDidit(): Promise<void> {
  console.log('\nDidit');
  if (!env('DIDIT_API_KEY')) return bad('cannot ask Didit without DIDIT_API_KEY');

  await section('workflow and credits', async () => {
    const [list, billing] = await Promise.all([didit('workflows/?limit=100'), didit('billing/balance/')]);
    const id = env('DIDIT_WORKFLOW_ID');
    const wf = (list.results ?? []).find((w: any) => w.uuid === id || w.workflow_id === id);
    if (!wf) return bad('DIDIT_WORKFLOW_ID is not a workflow in this Didit application');
    if (wf.status !== 'published' || wf.is_archived) bad('the workflow is not published');
    else ok('the workflow exists and is published');
    if (Number(billing.balance) < Number(wf.total_price)) {
      bad('not enough credits for one check: Didit refuses to create sessions until you top up');
    } else ok('enough credits for at least one check');
  });

  await section('webhook', async () => {
    const list = await didit('webhook/destinations/');
    const active = (Array.isArray(list) ? list : []).filter((d: any) => d.enabled);
    if (!active.length) return bad('no enabled webhook destination');
    for (const [i, d] of active.entries()) {
      const label = `webhook destination ${i + 1}`;
      if (!String(d.url).endsWith('/api/kyc-webhook')) bad(`${label} does not end in /api/kyc-webhook`);
      if (!(d.subscribed_events ?? []).includes('status.updated')) bad(`${label} is not subscribed to status.updated`);
      if (d.secret_last4 && env('DIDIT_WEBHOOK_SECRET').endsWith(d.secret_last4)) ok(`${label}: secret matches`);
      else bad(`${label}: secret does not match DIDIT_WEBHOOK_SECRET`);
      await checkHost(label, String(d.url)); // Didit never follows redirects
    }
  });
}

checkSettings();
if (env('APP_URL')) await checkHost('APP_URL', env('APP_URL'));
if (process.argv.includes('--didit')) await checkDidit();
console.log(problems ? `\n${problems} problem(s) found.` : '\nNo problems found.');
process.exitCode = problems ? 1 : 0;

export {};
