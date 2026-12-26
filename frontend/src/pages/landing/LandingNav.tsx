import { useEffect, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { HelpCircle, Menu, Wallet, X } from 'lucide-react';
import { FOCUS, OpenAppCta, SectionLink } from './parts';
import { ThemeSwitch } from './ThemeSwitch';
import { DUR, EASE } from '../../components/motion/MotionProvider';
import { PactaLogo } from '../../components/PactaLogo';

export const SECTIONS = [
  { id: 'pacts', label: 'Pacts' },
  { id: 'features', label: 'Features' },
  { id: 'trust', label: 'Proof' },
  { id: 'how', label: 'How it works' },
  { id: 'instaward', label: 'Instaward' },
  { id: 'faq', label: 'FAQ' },
] as const;

// Sticky landing nav: transparent, then a thin border and blur once scrolled.
// The section in view is marked (aria-current).
export function LandingNav({ onConnect, onHelp, connecting }: { onConnect: () => void; onHelp: () => void; connecting: boolean }) {
  const [active, setActive] = useState<string>('top');
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: '-35% 0px -55% 0px', threshold: [0, 0.25, 0.5] },
    );
    for (const id of ['top', ...SECTIONS.map((s) => s.id)]) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => {
      window.removeEventListener('scroll', onScroll);
      io.disconnect();
    };
  }, []);

  return (
    <header
      className={`sticky top-0 z-30 border-b transition-colors duration-200 ${
        scrolled || open ? 'border-hairline bg-canvas/85 backdrop-blur-md' : 'border-transparent bg-canvas'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
        <SectionLink to="top" onGo={() => setOpen(false)} className={`flex min-h-tap items-center gap-2.5 rounded-control ${FOCUS}`}>
          <PactaLogo />
          <span className="text-[19px] font-bold tracking-tight text-ink">PACTA</span>
        </SectionLink>

        <nav aria-label="Landing" className="hidden lg:block">
          <ul className="flex items-center">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <SectionLink
                  to={s.id}
                  aria-current={active === s.id ? 'true' : undefined}
                  className={`inline-flex min-h-tap items-center rounded-pill px-3.5 text-[14px] font-semibold transition ${FOCUS} ${
                    active === s.id ? 'bg-mist text-ink' : 'text-slate hover:text-ink'
                  }`}
                >
                  {s.label}
                </SectionLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-1">
          <ThemeSwitch />
          <button
            type="button"
            onClick={onHelp}
            aria-label="Take a tour"
            title="Take a tour"
            className={`grid h-11 w-11 place-items-center rounded-pill text-slate transition hover:bg-mist hover:text-ink ${FOCUS}`}
          >
            <HelpCircle size={20} aria-hidden />
          </button>
          <button
            type="button"
            onClick={onConnect}
            disabled={connecting}
            data-tour="connect"
            className={`ml-1 hidden h-11 items-center gap-2 rounded-pill bg-accent px-4 text-[14px] font-bold text-on-accent transition hover:bg-accent-deep active:scale-[0.97] disabled:opacity-60 sm:inline-flex ${FOCUS}`}
          >
            <Wallet size={16} aria-hidden />
            {connecting ? 'Connecting' : 'Connect wallet'}
          </button>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="lp-mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className={`grid h-11 w-11 place-items-center rounded-pill text-ink transition hover:bg-mist lg:hidden ${FOCUS}`}
          >
            {open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <m.nav
            id="lp-mobile-menu"
            aria-label="Landing"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: DUR.ui, ease: EASE }}
            className="overflow-hidden border-t border-hairline lg:hidden"
          >
            <ul className="mx-auto max-w-6xl px-5 py-3">
              {SECTIONS.map((s) => (
                <li key={s.id}>
                  <SectionLink
                    to={s.id}
                    onGo={() => setOpen(false)}
                    aria-current={active === s.id ? 'true' : undefined}
                    className={`flex min-h-tap w-full items-center rounded-control px-3 text-[16px] font-semibold ${FOCUS} ${
                      active === s.id ? 'bg-mist text-ink' : 'text-slate'
                    }`}
                  >
                    {s.label}
                  </SectionLink>
                </li>
              ))}
              <li className="grid gap-2 pb-2 pt-3">
                <OpenAppCta className="w-full" />
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onConnect();
                  }}
                  className={`flex h-12 w-full items-center justify-center gap-2 rounded-pill border border-hairline-strong text-[15px] font-bold text-ink sm:hidden ${FOCUS}`}
                >
                  <Wallet size={16} aria-hidden />
                  Connect wallet
                </button>
              </li>
            </ul>
          </m.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
