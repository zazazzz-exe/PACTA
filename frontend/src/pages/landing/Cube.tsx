import type { CSSProperties } from 'react';

// A floating background cube: a piece of a payment. Decoration only, so it is
// hidden from screen readers and never sits under text. "ember" is lit orange,
// "glass" is a see-through navy block. Place it with className.
export function Cube({ kind, size, turn = 0, rise = 12, seconds = 9, delay = 0, className = '' }: {
  kind: 'ember' | 'glass';
  size: number;
  turn?: number;
  rise?: number;
  seconds?: number;
  delay?: number;
  className?: string;
}) {
  const style = { width: size, height: size, '--turn': `${turn}deg`, '--rise': `${-rise}px`, animationDuration: `${seconds}s`, animationDelay: `${delay}s` } as CSSProperties;
  return (
    <span aria-hidden style={style} className={`lp-cube lp-cube-${kind} ${className}`}>
      <svg viewBox="0 0 100 100" width="100%" height="100%" focusable="false">
        <path className="lp-cube-left" d="M12 29 50 50V92L12 71Z" />
        <path className="lp-cube-right" d="M88 29 50 50V92L88 71Z" />
        <path className="lp-cube-top" d="M50 8 88 29 50 50 12 29Z" />
      </svg>
    </span>
  );
}
