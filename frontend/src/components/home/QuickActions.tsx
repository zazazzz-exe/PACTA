import { m } from 'framer-motion';
import { ArrowDownLeft, ArrowUpRight, Repeat, ShieldCheck, type LucideIcon } from 'lucide-react';
import { t } from '../../lib/strings';

// Four quick actions in one compact card: rounded-square icon containers, one
// icon size, a clear label, hover lift and a 0.96 press. Color carries meaning:
// blue is money (Send is the solid main action, Receive and Convert are tinted)
// and orange is protection ("New Pact"). New Pact is disabled (reason as its
// description) on networks where Pacts are not configured.
interface Props {
  onSend: () => void;
  onReceive: () => void;
  onConvert: () => void;
  onNewPact: () => void;
  pactsAvailable: boolean;
  /** Send carries the screen's one blue glow unless a bigger blue button is showing. */
  glowSend?: boolean;
}

interface Tile {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  look?: string;
  disabled?: boolean;
  hint?: string;
}

const TINTED = 'bg-accent-tint text-accent group-hover:bg-accent group-hover:text-on-accent';

export function QuickActions({ onSend, onReceive, onConvert, onNewPact, pactsAvailable, glowSend = true }: Props) {
  const tiles: Tile[] = [
    { label: t('actions.send'), icon: ArrowUpRight, onClick: onSend, look: `bg-accent text-on-accent ${glowSend ? 'shadow-glow' : ''}` },
    { label: t('actions.receive'), icon: ArrowDownLeft, onClick: onReceive },
    { label: t('actions.convert'), icon: Repeat, onClick: onConvert },
    {
      label: t('actions.newPact'),
      icon: ShieldCheck,
      onClick: onNewPact,
      look: 'bg-pact text-on-pact group-hover:bg-pact-deep',
      disabled: !pactsAvailable,
      hint: pactsAvailable ? undefined : t('actions.pactsUnavailable'),
    },
  ];
  return (
    <nav aria-label={t('actions.title')} className="grid grid-cols-4 gap-1 rounded-card border border-card bg-paper p-2 shadow-card sm:gap-2 sm:p-3">
      {tiles.map(({ label, icon: Icon, onClick, look = TINTED, disabled, hint }) => (
        <m.button
          key={label}
          type="button"
          onClick={onClick}
          disabled={disabled}
          title={hint}
          aria-description={hint}
          whileHover={disabled ? undefined : { y: -2 }}
          whileTap={disabled ? undefined : { scale: 0.96 }}
          className="group flex min-h-tap flex-col items-center gap-2 rounded-tile py-2 text-[13px] font-semibold text-ink transition-colors hover:bg-mist/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className={`grid h-12 w-12 place-items-center rounded-[16px] transition ${look}`}>
            <Icon size={22} aria-hidden strokeWidth={2.2} />
          </span>
          {label}
        </m.button>
      ))}
    </nav>
  );
}
