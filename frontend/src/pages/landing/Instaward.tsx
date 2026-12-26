import { ArrowUpRight } from 'lucide-react';
import { Cube } from './Cube';
import { FOCUS, SectionTitle } from './parts';

// States the award and nothing more. Stellar's brand policy bans implying that
// they endorse PACTA; the footer carries the disclaimer.
const ABOUT_URL = 'https://stellar.gitbook.io/scf-handbook/scf-awards/instawards';

export function Instaward() {
  return (
    <section id="instaward" aria-labelledby="lp-instaward-title" className="lp-wire lp-wire-spill isolate overflow-x-clip px-5 py-20 sm:py-28">
      <Cube kind="glass" size={104} turn={12} rise={14} seconds={12} className="-right-6 top-8 -z-10 hidden md:block" />
      <Cube kind="ember" size={50} turn={-12} seconds={8} delay={-3} className="lp-cube-small bottom-5 right-8 -z-10 sm:bottom-9 sm:right-[15%]" />
      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-2 lg:gap-16">
        <SectionTitle id="lp-instaward-title">
          PACTA is part of the <span className="lp-neon">Stellar Instawards.</span>
        </SectionTitle>
        <div className="lg:pt-2">
          <p className="text-[17px] leading-relaxed text-slate">
            Instawards are small grants from the Stellar Community Fund for early builders, offered through local Stellar
            Ambassador Chapters.
          </p>
          <a
            href={ABOUT_URL}
            target="_blank"
            rel="noreferrer"
            className={`mt-3 inline-flex min-h-tap items-center gap-1.5 rounded-control text-[16px] font-bold text-accent hover:underline ${FOCUS}`}
          >
            About Instawards
            <ArrowUpRight size={18} aria-hidden />
          </a>
        </div>
      </div>
    </section>
  );
}
