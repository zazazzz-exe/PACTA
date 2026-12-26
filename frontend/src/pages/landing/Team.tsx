import { TEAM } from './content';
import { Cube } from './Cube';
import { SectionTitle } from './parts';

export function Team() {
  return (
    <section id="team" aria-labelledby="lp-team-title" className="lp-wash relative isolate overflow-x-clip border-t border-hairline px-5 py-20 sm:py-28">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="relative">
          <SectionTitle id="lp-team-title">Built in the Philippines</SectionTitle>
          <p className="mt-5 max-w-sm text-[17px] leading-relaxed text-slate">The people behind PACTA.</p>
          <Cube kind="glass" size={112} turn={-12} rise={14} seconds={12} className="bottom-6 left-10 hidden lg:block" />
          <Cube kind="ember" size={44} turn={14} seconds={8} delay={-3} className="bottom-28 left-44 hidden lg:block" />
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:gap-4">
          {TEAM.map((p) => (
            <li key={p.name} className={`lp-glass lp-glass-${p.glass} relative rounded-card`}>
              <div className="lp-portrait aspect-square rounded-t-[23px]">
                <img src={p.photo} alt={`Portrait of ${p.name}`} width={640} height={640} loading="lazy" decoding="async" className="relative h-full w-full object-cover" />
              </div>
              <div className="p-4 sm:p-5">
                <h3 className="text-[16px] font-bold leading-snug sm:text-[18px] text-ink">{p.name}</h3>
                <p className="mt-0.5 text-[15px] text-slate">{p.role}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
