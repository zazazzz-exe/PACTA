import { TONES, toneIndex } from './ui/Avatar';

// Original token marks (not issuer logos): USDC a blue coin, XLM a dark
// indigo coin, anything else a tinted letter coin picked from its key.
// Decorative; the code is always printed next to it.
const KNOWN: Record<string, string> = {
  USDC: 'bg-coin-usdc text-on-accent',
  XLM: 'bg-coin-xlm text-on-accent ring-1 ring-on-accent/10',
  EURC: 'bg-coin-eurc text-on-accent',
};

export function TokenIcon({ code, seed, size = 40 }: { code: string; seed?: string; size?: number }) {
  const cls = KNOWN[code.toUpperCase()] ?? TONES[toneIndex(seed ?? code)];
  const label = code.toUpperCase() === 'USDC' ? '$' : code.toUpperCase() === 'XLM' ? '✦' : code.slice(0, 1);
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
      className={`grid shrink-0 place-items-center rounded-full font-bold shadow-coin ${cls}`}
    >
      {label}
    </span>
  );
}
