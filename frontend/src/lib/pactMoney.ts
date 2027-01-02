// Contract amounts shown with the asset they are really in. A Pact can settle in
// any asset (its `token`), so the code is always asked for, never assumed.
import { PHP_RATES } from './config';
import type { Agreement } from './contract';
import { fromBaseUnits } from './format';
import { formatBaseUnits } from './money';
import { tokenCodeForSac } from './pactSummary';

export interface TokenTotal {
  code: string;
  amount: bigint; // base units
}

// "1.00 USDC"
export const formatToken = (base: bigint, code: string): string => `${formatBaseUnits(base, code).display} ${code}`;

// Sum per asset, leaving out the ones at zero. Different assets are never added up.
export function tokenTotals(pacts: Agreement[], amountOf: (a: Agreement) => bigint): TokenTotal[] {
  const sums = new Map<string, bigint>();
  for (const a of pacts) {
    const code = tokenCodeForSac(a.token);
    sums.set(code, (sums.get(code) ?? 0n) + amountOf(a));
  }
  return [...sums].filter(([, amount]) => amount > 0n).map(([code, amount]) => ({ code, amount }));
}

// "3.00 USDC + 5.00 XLM"
export const totalsText = (totals: TokenTotal[]): string =>
  totals.map((t) => formatToken(t.amount, t.code)).join(' + ') || '0';

// Pesos at the indicative rates, unrounded. Undefined when an asset has no rate: a
// partial sum would be wrong.
export function phpValue(totals: TokenTotal[]): number | undefined {
  let php = 0;
  for (const t of totals) {
    const rate = PHP_RATES[t.code];
    if (rate === undefined) return undefined;
    php += fromBaseUnits(t.amount) * rate;
  }
  return php;
}

// "≈ ₱4,200" next to a token amount (DESIGN §6.4). Display only.
export function phpEstimate(totals: TokenTotal[]): string | null {
  const php = totals.length > 0 ? phpValue(totals) : undefined;
  return php === undefined ? null : `≈ ₱${Math.round(php).toLocaleString()}`;
}
