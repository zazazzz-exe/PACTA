// UI strings for the Home screen and shared wallet surfaces, kept in one place
// so a Tagalog (or other) translation can be added later as another table.
// Rules (CLAUDE.md): no em-dashes in UI copy; PHP is always labeled an estimate.

export type Locale = 'en';

const en = {
  'greeting.morning': 'Good morning',
  'greeting.afternoon': 'Good afternoon',
  'greeting.evening': 'Good evening',
  'greeting.withName': '{greeting}, {name}',

  'balance.label': 'Total balance',
  'balance.show': 'Show balance',
  'balance.hide': 'Hide balance',
  'balance.hidden': 'Balance hidden',
  'balance.currency': 'Display currency',
  'balance.estimate': 'estimate',
  'balance.indicative': 'Indicative rate, not a quote',
  'balance.copyAddress': 'Copy address',
  'balance.walletAddress': 'Wallet address',

  'actions.title': 'Quick actions',
  'actions.send': 'Send',
  'actions.receive': 'Receive',
  'actions.convert': 'Convert',
  'actions.newPact': 'New Pact',
  'actions.pactsUnavailable': 'Pacts are not available on this network yet.',

  'tip.title': 'Protect your next payment',
  'tip.body': 'Send it as a Pact and release it through milestones.',
  'tip.cta': 'Try it',
  'tip.dismiss': 'Dismiss tip',

  'pacts.title': 'Active Pacts',
  'pacts.seeAll': 'See all',
  'pacts.empty.title': 'No active Pacts yet',
  'pacts.empty.body': 'A Pact helps you protect payments and release funds step by step.',
  'pacts.empty.cta': 'Start a Pact',
  'pacts.next': 'Next: milestone {n} of {total}',
  'pacts.awaitingBond': 'Waiting for the recipient bond',
  'pacts.awaitingDeposit': 'Waiting for the deposit',
  'pacts.allReleased': 'All milestones released',
  'pacts.youSend': 'You send',
  'pacts.youReceive': 'You receive',
  'pacts.progress': '{done} of {total} milestones released',
  'pacts.cardTitle': 'Pact #{id}',
  'pacts.to': 'To',
  'pacts.from': 'From',
  'pacts.secured': 'Secured',
  'pacts.view': 'View Pact',
  'pacts.status.awaitingBond': 'Awaiting bond',
  'pacts.status.awaitingDeposit': 'Awaiting deposit',
  'pacts.status.active': 'Active',
  'pacts.status.released': 'Fully released',

  'assets.title': 'Assets',
  'assets.refresh': 'Refresh',
  'assets.refreshing': 'Refreshing',
  'assets.showEmpty': 'Show empty assets ({count})',
  'assets.hideEmpty': 'Hide empty assets',
  'assets.unverified': 'Unverified',
  'assets.testnetOnly': 'Testnet only',
  'assets.empty': 'No assets yet. Receive some to get started.',
  'assets.noRate': 'No rate',
  'assets.optional': 'Optional',
  'assets.optionalHint': 'Not needed for fees',

  'setup.title': 'Set up your wallet for free',
  'setup.body': 'PACTA covers the setup and every network fee, so you never need XLM. One signature adds USDC to your wallet.',
  'setup.cta': 'Set up for free',
  'setup.working': 'Setting up',
  'setup.error': 'Setup did not finish. Please try again.',
  'setup.errorSession': 'Your session expired. Reconnect your wallet and try again.',
  'setup.errorBusy': 'Free setup is busy right now. Please try again later.',

  'fee.coveredLabel': 'Paid by PACTA',
  'fee.coveredNote': 'PACTA pays the network fee, so no XLM is needed.',

  'activity.title': 'Recent activity',
  'activity.seeAll': 'See all',
  'activity.empty': 'No activity yet. Payments you send or receive show up here.',
  'activity.received': 'Received',
  'activity.paymentReceived': 'Payment received',
  'activity.paymentSent': 'Payment sent',
  'receipt.title': 'Payment details',
  'receipt.completed': 'Completed',
  'receipt.from': 'From',
  'receipt.to': 'To',
  'receipt.date': 'Date',
  'receipt.tx': 'Transaction',
  'receipt.copyAddress': 'Copy address',
  'receipt.copyTx': 'Copy transaction hash',
  'receipt.explorer': 'View on Stellar Expert',
  'assets.viewAll': 'View all assets ({count})',
  'assets.viewLess': 'Show fewer assets',
  'activity.sent': 'Sent',
  'activity.from': 'from {who}',
  'activity.to': 'to {who}',

  'error.title': 'We could not load this',
  'error.retry': 'Try again',

  'sheet.close': 'Close',
  'sheet.send': 'Send',
  'sheet.receive': 'Receive',

  'connect.title': 'Your wallet',
  'connect.body': 'Connect a wallet to see your balance, send, receive, and convert.',

  'passkey.sheetTitle': 'Open your wallet',
  'passkey.intro': 'Use your fingerprint, face or screen lock. No seed phrase and no XLM needed.',
  'passkey.welcomeBack': 'Welcome back. Your wallet is {address}.',
  'passkey.create': 'Create a wallet',
  'passkey.creating': 'Creating your wallet',
  'passkey.createNew': 'New wallet',
  'passkey.signIn': 'Sign in with your passkey',
  'passkey.signInAny': 'Other passkey',
  'passkey.signInExisting': 'I already have a PACTA wallet',
  'passkey.external': 'Connect a Stellar wallet',
  'passkey.externalHint': 'Freighter, xBull or Hana',
  'passkey.backupTitle': 'Add a backup passkey',
  'passkey.backupBody':
    'Your wallet is ready. If you lose your passkey, a second one on another phone, tablet or security key is the only way back in. PACTA cannot recover your wallet for you.',
  'passkey.add': 'Add a backup passkey',
  'passkey.adding': 'Follow the prompts on your device',
  'passkey.skip': 'Skip for now',
  'passkey.later': 'You can add or remove passkeys later in Profile.',
  'passkey.cardTitle': 'Passkeys',
  'passkey.cardBody': 'Any of these can open this wallet and approve payments.',
  'passkey.cardOnlyOne': 'You have one passkey. If you lose it, nobody can open this wallet. Add a backup on another device.',
  'passkey.cardError': 'We could not read your passkeys. Please try again in a moment.',
  'passkey.item': 'Passkey {n}',
  'passkey.inUse': 'In use here',
  'passkey.remove': 'Remove passkey {n}',
  'passkey.removeTitle': 'Remove this passkey?',
  'passkey.removeBody': 'It will no longer open this wallet. You approve this with a passkey that stays.',
  'passkey.removeBodyCurrent':
    'This is the passkey you are using now, so you will be signed out. You approve this with another passkey that stays.',
  'passkey.removeConfirm': 'Remove',

  'confirm.passkey': 'Confirm with your passkey',
  'confirm.wallet': 'Confirm with your wallet',
  'phone.confirm': 'Confirm this wallet is yours first. It moves no funds.',
  'phone.publicPasskey':
    'Your number works inside PACTA. It cannot be listed for other Stellar wallets yet, because most of them cannot pay a passkey wallet.',

  'convert.passkey': 'Converting is not available for passkey wallets yet. You can send, receive and use Pacts with USDC and XLM.',

  'header.testnet': 'testnet',
  'header.help': 'Take a tour',
} as const;

export type StringKey = keyof typeof en;

const TABLES: Record<Locale, Record<StringKey, string>> = { en };
let current: Locale = 'en';

export function setLocale(locale: Locale): void {
  current = locale;
}

// t('greeting.withName', { greeting: 'Good morning', name: 'Juan' })
export function t(key: StringKey, vars?: Record<string, string | number>): string {
  const raw = TABLES[current][key] ?? en[key];
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

// Time-of-day greeting: morning 5:00-11:59, afternoon 12:00-17:59, else evening.
export function greetingFor(date: Date, name?: string): string {
  const h = date.getHours();
  const greeting =
    h >= 5 && h < 12 ? t('greeting.morning') : h >= 12 && h < 18 ? t('greeting.afternoon') : t('greeting.evening');
  const clean = name?.trim();
  return clean ? t('greeting.withName', { greeting, name: clean.split(/\s+/)[0] }) : greeting;
}
