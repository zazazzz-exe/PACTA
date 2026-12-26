import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from 'react';

// Small building blocks shared by the landing sections.

// True until the page is running in a browser and the element is still below the
// screen; then false until it scrolls into view. The static HTML is therefore
// always fully visible, and nothing on screen is ever hidden to be animated in.
export function useShown<T extends HTMLElement>(): [RefObject<T>, boolean] {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    setShown(false);
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        setShown(true);
        io.disconnect();
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, shown];
}

// Rise into place on first scroll into view.
export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const [ref, shown] = useShown<HTMLDivElement>();
  const style: CSSProperties | undefined = delay ? { transitionDelay: `${delay}s` } : undefined;
  return (
    <div ref={ref} style={style} className={`lp-reveal ${shown ? '' : 'lp-wait'} ${className}`}>
      {children}
    </div>
  );
}

export function SectionTitle({ id, children, className = '' }: { id: string; children: ReactNode; className?: string }) {
  return (
    <h2 id={id} className={`text-balance text-[34px] font-bold leading-[1.08] tracking-[-0.025em] text-ink sm:text-[50px] ${className}`}>
      {children}
    </h2>
  );
}

export const FOCUS =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas';

const ctaBase = `inline-flex h-14 items-center justify-center gap-2 rounded-pill px-7 text-[16px] font-bold transition hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] ${FOCUS}`;

// Buttons that go somewhere are links, so they work before and without scripts.
// Blue opens the app; orange is for Pacts only.
export function OpenAppCta({ className = '' }: { className?: string }) {
  return (
    <a href="#/home" className={`${ctaBase} bg-accent text-on-accent shadow-glow hover:bg-accent-deep ${className}`}>
      Open app
    </a>
  );
}

export function PactLink({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <SectionLink to="pacts" className={`${ctaBase} bg-pact text-on-pact shadow-glow-pact hover:bg-pact-deep ${className}`}>
      {children}
    </SectionLink>
  );
}

// In-page link. The href works on its own; with scripts it scrolls without
// changing the address, because the app routes on the hash.
export function SectionLink({
  to,
  children,
  className = '',
  onGo,
  ...rest
}: {
  to: string;
  children: ReactNode;
  className?: string;
  onGo?: () => void;
  'aria-current'?: 'true';
  'data-tour'?: string;
}) {
  const go = (e: MouseEvent) => {
    e.preventDefault();
    onGo?.();
    scrollToId(to);
  };
  return (
    <a href={`#${to}`} onClick={go} className={className} {...rest}>
      {children}
    </a>
  );
}

export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

// A real app screen in a phone frame, in the theme the page is using.
export function Phone({ screen, alt, height, className = '' }: { screen: 'home' | 'pact' | 'send' | 'receive' | 'convert'; alt: string; height: number; className?: string }) {
  return (
    <div className={`lp-phone ${className}`}>
      {(['dark', 'light'] as const).map((theme) => (
        <img
          key={theme}
          src={`/landing/${screen}-${theme}.webp`}
          alt={alt}
          width={640}
          height={height}
          loading="lazy"
          decoding="async"
          className={`lp-${theme}-only`}
        />
      ))}
    </div>
  );
}
