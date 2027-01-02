import { describe, it, expect, vi } from 'vitest';
import type { Agreement } from './contract';
import { deadlineLabel, ownPacts } from './agreementView';
import { formatToken, phpEstimate, tokenTotals, totalsText } from './pactMoney';
import { TESTNET_SACS } from './tokenSac';
import { tokenCodeForSac } from './pactSummary';

// The real module loads the browser wallet kit.
vi.mock('./contract', () => ({ Status: { Pending: 0, Active: 1, Completed: 2, Refunded: 3, Cancelled: 4 } }));

const usdcSac = Object.entries(TESTNET_SACS).find(([k]) => k.startsWith('USDC'))![1];
const xlmSac = TESTNET_SACS['XLM:native'];
const ONE = 10_000_000n;

describe('Pact amounts use the Pact\'s own asset', () => {
  it('labels a USDC Pact in USDC, never XLM', () => {
    expect(formatToken(ONE, tokenCodeForSac(usdcSac))).toBe('1.00 USDC');
    expect(formatToken(ONE, tokenCodeForSac(xlmSac))).toBe('1.00 XLM');
  });

  it('estimates pesos at that asset\'s rate, and not at all without one', () => {
    expect(phpEstimate([{ code: 'USDC', amount: ONE }])).toBe('≈ ₱56');
    expect(phpEstimate([{ code: 'XLM', amount: ONE }])).toBe('≈ ₱22');
    expect(phpEstimate([{ code: 'tokens', amount: ONE }])).toBeNull();
  });
});

describe('totals across Pacts', () => {
  const pact = (token: string, capital: bigint) => ({ token, capital }) as unknown as Agreement;
  const pacts = [pact(usdcSac, ONE), pact(xlmSac, 5n * ONE), pact(usdcSac, 2n * ONE), pact(xlmSac, 0n)];

  it('never adds different assets together', () => {
    const totals = tokenTotals(pacts, (a) => a.capital);
    expect(totals).toEqual([{ code: 'USDC', amount: 3n * ONE }, { code: 'XLM', amount: 5n * ONE }]);
    expect(totalsText(totals)).toBe('3.00 USDC + 5.00 XLM');
    expect(phpEstimate(totals)).toBe('≈ ₱278');
  });

  it('shows a plain zero when there is nothing, and no estimate when a rate is missing', () => {
    expect(totalsText([])).toBe('0');
    expect(phpEstimate([])).toBeNull();
    expect(phpEstimate([{ code: 'USDC', amount: ONE }, { code: 'tokens', amount: ONE }])).toBeNull();
  });
});

describe('your Pacts', () => {
  const p = (investor: string, trader: string) => ({ investor, trader }) as unknown as Agreement;
  const [paying, receiving, other] = [p('ME', 'A'), p('B', 'ME'), p('A', 'B')];
  it('keeps only the ones you pay or receive', () => {
    expect(ownPacts([paying, other, receiving], 'ME')).toEqual([paying, receiving]);
    expect(ownPacts([paying, other], null)).toEqual([]);
  });
});

describe('time left on a Pact', () => {
  const left = (secs: number) => deadlineLabel({ deadline: BigInt(1000 + secs) } as unknown as Agreement, 1000);
  it('counts minutes and hours on the last day', () => {
    expect([left(0), left(30), left(60), left(61), left(3600), left(3601), left(86_399)]).toEqual([
      'Refund available', '1 minute left', '1 minute left', '2 minutes left', '1 hour left', '2 hours left', '24 hours left',
    ]);
    expect([left(86_400), left(86_401)]).toEqual(['1 day left', '2 days left']);
  });
});
