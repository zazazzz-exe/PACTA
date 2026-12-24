import type { ReactNode } from 'react';
import { m, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUp, CheckCircle2, QrCode, Repeat } from 'lucide-react';
import { EASE } from '../../components/motion/MotionProvider';
import { PactShield } from '../../components/home/PactShield';
import { Eyebrow, Reveal, VIEWPORT } from './parts';

// §E: editorial bento grid with four asymmetrical feature cards, each with a
// small animated visual, hover elevation and a clear CTA.
export function Features({ onConnect, onPacts }: { onConnect: () => void; onPacts: () => void }) {
  return (
    <section id="features" aria-labelledby="lp-features-title" className="px-5 py-24 sm:py-32" data-tour="how">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:items-end">
          <Reveal>
            <Eyebrow>Features</Eyebrow>
            <h2 id="lp-features-title" className="mt-4 text-[36px] font-bold leading-[1.05] tracking-[-0.02em] text-ink sm:text-[52px]">
              Move money <span className="text-accent">without the complexity.</span>
            </h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="text-[17px] leading-relaxed text-slate lg:pb-2">
              Your money. Your control. One wallet to send, receive and convert, and a protected way to pay when it matters.
            </p>
          </Reveal>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-6">
          <FeatureCard
            className="md:col-span-4"
            title="Send money"
            body="Send digital assets with a simple, guided payment experience."
            cta="Start sending"
            onCta={onConnect}
            visual={<SendVisual />}
          />
          <FeatureCard
            className="md:col-span-2"
            title="Receive payments"
            body="Receive funds through your wallet address or QR code."
            cta="Get paid"
            onCta={onConnect}
            visual={<QrVisual />}
          />
          <FeatureCard
            className="md:col-span-2"
            title="Convert assets"
            body="Exchange supported digital assets through a streamlined interface."
            cta="Convert"
            onCta={onConnect}
            visual={<SwapVisual />}
          />
          <FeatureCard
            className="md:col-span-4"
            title="Protected Pacts"
            body="Organize agreements and milestone-based payment releases."
            cta="See how Pacts work"
            onCta={onPacts}
            visual={<PactVisual />}
            pact
          />
        </div>
      </div>
    </section>
  );
}

function FeatureCard({
  title,
  body,
  cta,
  onCta,
  visual,
  className = '',
  pact = false,
}: {
  title: string;
  body: string;
  cta: string;
  onCta: () => void;
  visual: ReactNode;
  className?: string;
  pact?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <m.article
      className={`lp-card ${pact ? '!border-pact-line/50' : ''} group relative flex min-h-[300px] flex-col overflow-hidden rounded-card p-6 shadow-card transition-shadow hover:shadow-pop sm:p-7 ${className}`}
      initial={reduce ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      whileHover={{ y: -6 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.5, ease: EASE }}
    >
      <div className="relative flex flex-1 items-center justify-center py-4" aria-hidden>
        {visual}
      </div>
      <div className="relative">
        <h3 className="text-[22px] font-bold tracking-tight text-ink">{title}</h3>
        <p className="mt-1.5 max-w-md text-[15px] leading-relaxed text-slate">{body}</p>
        <button
          type="button"
          onClick={onCta}
          className={`mt-4 inline-flex min-h-tap items-center gap-1.5 rounded-pill text-[14px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text focus-visible:ring-offset-2 focus-visible:ring-offset-paper ${
            pact ? 'bg-pact px-5 text-on-pact hover:bg-pact-deep' : 'text-accent hover:gap-2.5'
          }`}
        >
          {cta} <ArrowRight size={16} aria-hidden />
        </button>
      </div>
    </m.article>
  );
}

function SendVisual() {
  return (
    <div className="lp-float-a lp-glass flex w-full max-w-[320px] items-center gap-4 rounded-tile p-4 shadow-pop">
      <span className="lp-up grid h-12 w-12 place-items-center rounded-pill bg-accent text-on-accent">
        <ArrowUp size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-bold text-ink">Payment sent</p>
        <p className="mono text-[12px] text-slate">to GD4L…DNFN</p>
      </div>
      <span className="mono text-[15px] font-bold text-ink">120.00</span>
    </div>
  );
}

function QrVisual() {
  return (
    <div className="lp-float-b relative overflow-hidden rounded-tile border border-hairline-strong bg-mist p-4">
      <QrCode size={96} className="text-ink" />
      <span className="lp-scan absolute inset-x-3 top-4 h-0.5 bg-accent-text" />
    </div>
  );
}

function SwapVisual() {
  return (
    <div className="flex items-center gap-3">
      <span className="lp-float-a grid h-16 w-16 place-items-center rounded-full bg-coin-xlm text-[13px] font-bold text-on-accent shadow-coin">
        XLM
      </span>
      <span className="grid h-10 w-10 place-items-center rounded-pill bg-mist text-accent">
        <Repeat size={18} className="lp-swap" />
      </span>
      <span className="lp-float-c grid h-16 w-16 place-items-center rounded-full bg-accent text-[12px] font-bold text-on-accent shadow-coin">
        USDC
      </span>
    </div>
  );
}

function PactVisual() {
  const reduce = useReducedMotion();
  return (
    <div className="flex w-full max-w-[420px] items-center gap-4">
      <PactShield size={60} />
      <div className="lp-glass flex-1 rounded-tile p-4">
        <p className="text-[13px] font-bold text-ink">Agreement · 3 milestones</p>
        <div className="mt-3 flex items-center gap-2">
          {[0, 1, 2].map((i) => (
            <m.span
              key={i}
              className={`h-2 flex-1 origin-left rounded-pill ${i < 2 ? 'bg-pact-line' : 'bg-hairline-strong'}`}
              initial={reduce ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={VIEWPORT}
              transition={{ duration: 0.5, ease: EASE, delay: 0.3 + i * 0.3 }}
            />
          ))}
        </div>
        <p className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-pact">
          <CheckCircle2 size={12} /> 2 released
        </p>
      </div>
    </div>
  );
}
