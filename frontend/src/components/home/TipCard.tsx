import { AnimatePresence, m } from 'framer-motion';
import { X } from 'lucide-react';
import { t } from '../../lib/strings';
import { useStoredState } from '../../lib/useStoredState';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { DUR, EASE } from '../motion/MotionProvider';
import { PactShield } from './PactShield';

// The protected-payment banner: an elevated card with the orange Pact
// shield, a short explanation and a "Try it" action. Dismissible (remembered
// on this device). A helpful feature card, not an ad.
export function TipCard({ onTry }: { onTry: () => void }) {
  const [dismissed, setDismissed] = useStoredState<boolean>('pacta.tip.pact.dismissed', false);
  return (
    <AnimatePresence initial={false}>
      {!dismissed && (
        <m.section
          aria-label={t('tip.title')}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: DUR.ui, ease: EASE }}
          className="overflow-hidden"
        >
          <div className="wallet-lift relative flex items-center gap-4 overflow-hidden rounded-card border border-card bg-mist p-4 pr-12 shadow-card sm:p-5 sm:pr-14">
            <PactShield size={52} />
            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-bold text-ink">{t('tip.title')}</h2>
              <p className="mt-0.5 text-[13px] leading-snug text-slate">{t('tip.body')}</p>
              <Button variant="pact" size="sm" className="mt-3" onClick={onTry}>
                {t('tip.cta')}
              </Button>
            </div>
            <IconButton label={t('tip.dismiss')} className="absolute right-1.5 top-1.5" onClick={() => setDismissed(true)}>
              <X size={18} aria-hidden />
            </IconButton>
          </div>
        </m.section>
      )}
    </AnimatePresence>
  );
}
