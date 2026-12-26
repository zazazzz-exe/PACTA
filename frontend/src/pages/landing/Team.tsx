import { TEAM } from './content';
import { SectionTitle } from './parts';

export function Team() {
  return (
    <section id="team" aria-labelledby="lp-team-title" className="border-t border-hairline px-5 py-20 sm:py-28">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <SectionTitle id="lp-team-title">Built in the Philippines</SectionTitle>
          <p className="mt-5 max-w-sm text-[17px] leading-relaxed text-slate">The people behind PACTA.</p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2">
          {TEAM.map((p) => (
            <li key={p.name} className="lp-card flex items-center gap-4 rounded-card p-5">
              <span aria-hidden className="grid h-16 w-16 shrink-0 place-items-center rounded-pill bg-accent-tint text-[20px] font-bold text-accent">
                {p.initials}
              </span>
              <div>
                <h3 className="text-[18px] font-bold leading-snug text-ink">{p.name}</h3>
                <p className="mt-0.5 text-[15px] text-slate">{p.role || 'Role to be added'}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
