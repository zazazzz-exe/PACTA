// Facts shown on the landing page that change over time, kept in one place.

// TEAM: fill in each `role`. While it is empty the page shows "Role to be added".
export const TEAM: { name: string; initials: string; role: string }[] = [
  { name: 'Zarrah Exekiel Valles', initials: 'ZV', role: '' },
  { name: 'Jecyn Vallirie Turbanos', initials: 'JT', role: '' },
];

export const REPO_URL = 'https://github.com/zazazzz-exe/PACTA';

// Network fees measured on Stellar testnet with one real Pact: three milestones,
// each step signed and paid directly so the fee is the network's own number.
// Evidence and method: docs/evidence/landing-fees.md.
export const FEES_MEASURED_ON = 'December 26, 2026';
export const FEES: { step: string; xlm: number; tx: string }[] = [
  { step: 'Create a Pact', xlm: 0.0299272, tx: 'eb9ce201549235d96e5f0ac78f9a758eaf1378dfa39794d579879e0064ea5113' },
  { step: 'Post the bond', xlm: 0.0103238, tx: 'abbd1c88c478e03107c0524688819411493587b4b03c5cf0c5bae3fbbb0bcd20' },
  { step: 'Deposit the payment', xlm: 0.0008898, tx: 'ec738a63276a495583a744fbc898ad2230b4864c16dae07ecc06b9ebec2505ec' },
  { step: 'Release a milestone', xlm: 0.0008406, tx: 'cf1c4c11d6318d1cc863617304d378c797df2304c3d28bef62b2d5630662c56b' },
  { step: 'Final release, bond returned', xlm: 0.0110458, tx: '79e4aeeff9d797033274f58a5b5c850e386d04a53d85e48c6de20a37554bd120' },
];

// INSTAWARD: update `state` and `note` as each deliverable moves.
export type DeliverableState = 'done' | 'active' | 'next';
export const DELIVERABLES: { title: string; body: string; state: DeliverableState; note: string }[] = [
  {
    title: 'Passkey smart wallet',
    body: 'Sign in with a fingerprint or face instead of a seed phrase.',
    state: 'active',
    note: 'Contract on testnet, app next',
  },
  {
    title: 'Pay by phone number',
    body: 'Send to a verified phone number. PACTA stores only a scrambled code, never the number.',
    state: 'active',
    note: 'Built on testnet, passkey support next',
  },
  {
    title: 'Claim by phone',
    body: 'Pay someone who has not signed up yet. They claim it, or you take it back after a set time.',
    state: 'next',
    note: 'Planned for January 2027',
  },
  {
    title: 'Tests, guides and evidence',
    body: 'Full tests on testnet, open guides, and a public record of every contract and transaction.',
    state: 'next',
    note: 'Planned for January 2027',
  },
];
