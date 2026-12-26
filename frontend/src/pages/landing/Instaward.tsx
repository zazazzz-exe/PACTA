import { DELIVERABLES, type DeliverableState } from './content';
import { Reveal, SectionTitle } from './parts';

// The Instaward and what it funds, drawn with the same bars as a Pact. Wording
// follows Stellar's brand policy: it states the award and implies no endorsement.
const LIT: Record<DeliverableState, string> = { done: 'w-full', active: 'w-1/2', next: 'hidden' };
const LABEL: Record<DeliverableState, string> = { done: 'Done', active: 'In progress', next: 'Next' };

export function Instaward() {
  return (
    <section id="instaward" aria-labelledby="lp-instaward-title" className="lp-wire lp-wire-spill px-5 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-6 lg:grid-cols-2 lg:gap-16">
          <SectionTitle id="lp-instaward-title">
            PACTA is a <span className="lp-neon">Stellar Instaward</span> recipient.
          </SectionTitle>
          <p className="text-[17px] leading-relaxed text-slate lg:pt-2">
            Instawards are small grants from the Stellar Community Fund for early builders, offered through local Stellar
            Ambassador Chapters. Ours covers the four pieces below, and we post the evidence for each one in the open.
          </p>
        </div>
        <ol className="mt-14 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {DELIVERABLES.map((d, i) => (
            <li key={d.title}>
              <Reveal delay={i * 0.08}>
                <div aria-hidden className="h-3 rounded-pill bg-hairline-strong">
                  <div className={`lp-lit h-full rounded-pill bg-pact ${LIT[d.state]}`} />
                </div>
                <p className="mt-5 text-[14px] font-bold text-pact">{LABEL[d.state]}</p>
                <h3 className="mt-1 text-[20px] font-bold tracking-tight text-ink">{d.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-slate">{d.body}</p>
                <p className="mt-3 text-[14px] font-semibold text-ink">{d.note}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
