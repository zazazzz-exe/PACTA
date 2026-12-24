import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

// Button (DESIGN §6.1). One primary action per screen.
// - primary:   pill, solid electric blue, white text. Full-size ones carry the
//              screen's one blue glow; small ones never glow.
// - pact:      pill, solid orange, dark text. Only for Pact and protection actions
//              (create, post bond, deposit, release). Full-size ones carry the
//              screen's one orange glow.
// - secondary: pill, surface + border, ink text
// - ghost:     pill, no surface, accent text
// - danger:    pill, outline in the error color (destructive)
// Presses scale to 0.96.
// Every size keeps the tap target at 44px or more.
export type ButtonVariant = 'primary' | 'pact' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'sm';

const base =
  'inline-flex items-center justify-center gap-2 rounded-pill font-semibold transition ' +
  'active:scale-[0.96] disabled:opacity-50 disabled:active:scale-100 disabled:cursor-not-allowed ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas';

const sizes: Record<ButtonSize, string> = {
  md: 'h-12 min-w-tap px-6 text-[15px]', // primary and pact glow at this size
  sm: 'h-11 min-w-tap px-4 text-[14px]',
};

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-deep',
  pact: 'bg-pact text-on-pact hover:bg-pact-deep',
  secondary:
    'bg-paper text-ink border border-card hover:border-accent/50 hover:bg-mist',
  ghost: 'bg-transparent text-accent hover:bg-accent-tint',
  danger: 'bg-transparent text-refund border border-refund/50 hover:bg-refund-tint',
};

const glows: Partial<Record<ButtonVariant, string>> = {
  primary: 'shadow-glow disabled:shadow-none',
  pact: 'shadow-glow-pact disabled:shadow-none',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', className = '', type = 'button', children, ...rest },
  ref,
) {
  const glow = size === 'md' ? (glows[variant] ?? '') : '';
  return (
    <button
      ref={ref}
      type={type}
      className={`${base} ${sizes[size]} ${variants[variant]} ${glow} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});
