import { useActiveNetwork } from '../../lib/activeNetwork';
import { SECTIONS } from './LandingNav';
import { REPO_URL } from './content';
import { SectionLink } from './parts';
import { PactaLogo } from '../../components/PactaLogo';

// Footer. Pages that do not exist yet (docs, support, privacy, terms) are
// shown as "coming soon" text rather than dead links.
const SOON = ['Documentation', 'Support', 'Privacy Policy', 'Terms of Service'];

export function LandingFooter() {
  const net = useActiveNetwork();
  return (
    <footer className="border-t border-hairline px-5 pb-28 pt-16 sm:pb-10">
      <div className="mx-auto grid max-w-6xl gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <PactaLogo />
            <span className="text-[19px] font-bold tracking-tight text-ink">PACTA</span>
          </div>
          <p className="mt-4 max-w-xs text-[14px] leading-relaxed text-slate">
            A non-custodial wallet for Stellar. Send, receive and convert, and protect the payments that matter with
            milestone-based Pacts.
          </p>
          <p className="mt-5 inline-flex items-center gap-2 rounded-pill border border-hairline px-3 py-1.5 text-[12px] font-semibold text-slate">
            <span className="h-1.5 w-1.5 rounded-pill bg-accent-text" aria-hidden />
            Stellar-powered · {net.label}
          </p>
        </div>

        <nav aria-label="Product">
          <p className="text-[15px] font-bold text-ink">Product</p>
          <ul className="mt-3">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <SectionLink
                  to={s.id}
                  className="inline-flex min-h-tap min-w-tap items-center text-[14px] text-slate transition hover:text-ink focus:outline-none focus-visible:underline"
                >
                  {s.label}
                </SectionLink>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="text-[15px] font-bold text-ink">Resources</p>
          <ul className="mt-3 space-y-3">
            <li>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-tap items-center text-[14px] text-accent hover:underline focus:outline-none focus-visible:underline"
              >
                Source code on GitHub
              </a>
            </li>
            {SOON.map((label) => (
              <li key={label} className="text-[14px] text-slate">
                {label} <span className="text-[12px] text-fog">(coming soon)</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="text-[15px] font-bold text-ink">Network</p>
          <ul className="mt-3 space-y-3 text-[14px] text-slate">
            <li>Connected network: {net.label}</li>
            <li>
              <a
                href={net.explorerBase}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-tap items-center text-accent hover:underline focus:outline-none focus-visible:underline"
              >
                Stellar Expert explorer
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="mx-auto mt-12 flex max-w-6xl flex-col gap-2 border-t border-hairline pt-6 text-[13px] text-fog sm:flex-row sm:justify-between">
        <p>© 2026 PACTA. Trust, written in code.</p>
        <p>PACTA does not hold your keys or funds.</p>
      </div>
      {/* Wording from the Stellar brand policy (stellar.org/brand-policy). Keep it. */}
      <p className="mx-auto mt-4 max-w-6xl text-[13px] leading-relaxed text-fog">
        PACTA is independent software, not affiliated with, sponsored or endorsed by the Stellar Development Foundation.
        &quot;Stellar&quot; is a trademark of the Stellar Development Foundation. All rights reserved.
      </p>
    </footer>
  );
}
