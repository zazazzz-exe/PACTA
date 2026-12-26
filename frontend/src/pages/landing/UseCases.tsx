import { Cube } from './Cube';
import { Reveal, SectionTitle } from './parts';

// When a Pact makes sense, each drawn as the bars it would be split into.
const CASES = [
  {
    title: 'Hiring a freelancer',
    body: 'Pay for the design, then the build, then the launch. Nobody has to trust the other with the full amount.',
    split: ['Design', 'Build', 'Launch'],
  },
  {
    title: 'Buying from an online seller',
    body: 'Release half when the parcel ships and the rest when it arrives as described.',
    split: ['Shipped', 'Arrived'],
  },
  {
    title: 'Fixing up the house',
    body: 'The contractor can see the money is there. You pay as each stage is finished.',
    split: ['Materials', 'Tiling', 'Paint', 'Final check'],
  },
];

export function UseCases() {
  return (
    <section aria-labelledby="lp-cases-title" className="lp-wash relative isolate overflow-x-clip px-5 py-20 sm:py-28">
      <Cube kind="ember" size={62} turn={12} rise={14} seconds={9} className="lp-cube-small right-5 top-5 -z-10 sm:right-[9%] sm:top-24" />
      <Cube kind="glass" size={96} turn={-14} seconds={12} delay={-5} className="right-[17%] top-14 -z-10 hidden md:block" />
      <div className="mx-auto max-w-6xl">
        <SectionTitle id="lp-cases-title" className="max-w-2xl">
          When to use a Pact
        </SectionTitle>
        <ul className="mt-10 divide-y divide-[var(--hairline)] border-y border-hairline">
          {CASES.map((c) => (
            <li key={c.title}>
              <Reveal className="grid items-center gap-5 py-8 md:grid-cols-[1fr_1.1fr] md:gap-12">
                <div>
                  <h3 className="text-[22px] font-bold tracking-tight text-ink">{c.title}</h3>
                  <p className="mt-2 max-w-md text-[16px] leading-relaxed text-slate">{c.body}</p>
                </div>
                <ol className="flex gap-1.5" aria-label="Example milestones">
                  {c.split.map((s) => (
                    <li key={s} className="lp-lit flex h-14 min-w-0 flex-1 items-center justify-center rounded-[14px] bg-pact px-1 text-center text-[13px] font-bold leading-tight text-on-pact sm:text-[15px]">
                      {s}
                    </li>
                  ))}
                </ol>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
