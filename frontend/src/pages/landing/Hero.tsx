import { Award } from 'lucide-react';
import { Cube } from './Cube';
import { FOCUS, OpenAppCta, PactLink, Phone, SectionLink } from './parts';

// Opens with the two real screens the product is about, a wallet and a Pact,
// standing in electric orange light.
export function Hero() {
  return (
    <section id="top" aria-labelledby="lp-hero-title" className="lp-hero relative isolate overflow-hidden">
      <div aria-hidden className="lp-drift" />
      <Cube kind="glass" size={84} turn={-14} seconds={11} className="-left-7 bottom-16 hidden xl:block" />
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-0 pt-10 sm:pt-14 lg:min-h-[720px] lg:grid-cols-[1.08fr_1fr] lg:gap-6 lg:pt-10">
        <div className="lg:pb-16">
          <SectionLink
            to="instaward"
            className={`inline-flex min-h-tap items-center gap-2 rounded-pill border border-pact-line bg-canvas px-4 text-[14px] font-bold text-pact shadow-[0_0_24px_rgb(var(--pact)/0.35)] transition hover:bg-pact-soft ${FOCUS}`}
          >
            <Award size={17} aria-hidden />
            Part of the Stellar Instawards
          </SectionLink>
          <h1 id="lp-hero-title" className="mt-6 text-[43px] font-bold leading-[1.02] tracking-[-0.035em] text-ink sm:text-[62px] lg:text-[70px]">
            Payments made <span className="text-accent">simple.</span>
            <br />
            Protection made <span className="lp-neon">certain.</span>
          </h1>
          <p className="mt-6 max-w-[34rem] text-[17px] leading-relaxed text-slate sm:text-[18px]">
            Send, receive and convert money on Stellar. When a payment needs protecting, send it as a Pact: a smart
            contract holds the money and releases it one milestone at a time.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <OpenAppCta />
            <PactLink>Try a Pact</PactLink>
          </div>
          <p className="mt-6 text-[14px] font-semibold text-slate" data-tour="network">
            Pacts run on Stellar testnet for now, with test money only.
          </p>
        </div>

        <figure className="lp-aura relative isolate mx-auto h-[500px] w-full max-w-[460px] sm:h-[600px] lg:h-[660px]">
          <Cube kind="glass" size={132} turn={12} rise={16} seconds={12} className="-right-20 -top-3 -z-10 hidden sm:block" />
          <Cube kind="glass" size={58} turn={-10} seconds={8} delay={-3} className="-left-3 top-[190px] -z-10 lg:-left-16 lg:top-[236px]" />
          <Cube kind="ember" size={38} turn={-12} seconds={7} delay={-2} className="left-[104px] top-5 z-20 sm:left-[142px] lg:left-[104px] lg:top-[104px]" />
          <Cube kind="ember" size={88} turn={14} rise={16} seconds={10} delay={-5} className="-right-14 bottom-[84px] z-20 sm:-right-12 lg:bottom-[150px]" />
          <Cube kind="glass" size={34} turn={18} seconds={9} delay={-6} className="-left-9 bottom-[92px] hidden lg:block" />
          <Cube kind="ember" size={20} turn={8} seconds={6} delay={-1} className="-right-14 top-[250px] hidden sm:block" />
          <img
            src="/brand/pacta-logo-640.png"
            alt=""
            width={640}
            height={640}
            className="lp-float-b absolute -left-1 top-2 z-20 h-24 w-24 sm:h-32 sm:w-32 lg:-left-12 lg:top-6"
          />
          <Phone
            screen="pact"
            height={1346}
            alt="A Pact in PACTA: 50 XLM protected, 2 of 4 milestones released"
            className="absolute right-0 top-0 w-[215px] rotate-[5deg] sm:w-[280px]"
          />
          <div className="lp-float absolute bottom-0 left-0 z-10 translate-y-16 sm:left-2">
            <Phone
              screen="home"
              height={1346}
              alt="The PACTA wallet home screen, with a balance and buttons to send, receive, convert and start a Pact"
              className="-mb-24 w-[215px] -rotate-[3deg] sm:w-[272px]"
            />
          </div>
        </figure>
      </div>
      <p className="sr-only">The screens show the PACTA app on Stellar testnet with example figures.</p>
    </section>
  );
}
