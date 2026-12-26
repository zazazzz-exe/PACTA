import { ArrowUpRight } from 'lucide-react';
import { CONTRACT_ID, WALLET_FACTORY_ID } from '../../lib/config';
import { TESTNET } from '../../lib/networks';
import { FEES, REPO_URL } from './content';
import { Cube } from './Cube';
import { FOCUS, SectionTitle } from './parts';

// Claims next to the evidence for them. Copy stays within what the product does
// today: no promise of absolute security.
const short = (id: string) => `${id.slice(0, 6)}...${id.slice(-6)}`;
const contract = (id: string) => `${TESTNET.explorerBase}/contract/${id}`;

const PROOF: { title: string; body: string; ref: string; href: string }[] = [
  { title: 'The Pact contract', body: 'Holds the money in every Pact. Testnet.', ref: short(CONTRACT_ID), href: contract(CONTRACT_ID) },
  { title: 'The passkey wallet factory', body: 'Creates wallets you open with a passkey. Testnet.', ref: short(WALLET_FACTORY_ID), href: contract(WALLET_FACTORY_ID) },
  {
    title: 'A Pact we ran from start to finish',
    body: 'See its final release. Testnet.',
    ref: short(FEES[FEES.length - 1].tx),
    href: `${TESTNET.explorerBase}/tx/${FEES[FEES.length - 1].tx}`,
  },
  { title: 'All of our code', body: 'Open source under the MIT license.', ref: 'GitHub', href: REPO_URL },
];

export function Trust() {
  return (
    <section id="trust" aria-labelledby="lp-trust-title" className="lp-wash relative isolate overflow-x-clip border-t border-hairline px-5 py-20 sm:py-28">
      <Cube kind="glass" size={78} turn={-16} seconds={12} className="-left-6 bottom-16 -z-10 hidden opacity-70 xl:block" />
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div>
          <SectionTitle id="lp-trust-title">Don&apos;t take our word for it.</SectionTitle>
          <p className="mt-5 text-[17px] leading-relaxed text-slate">
            PACTA never holds your keys or your money. You approve every payment in your own wallet, and a Pact&apos;s money
            sits in a public contract on Stellar.
          </p>
          <p className="mt-4 text-[17px] leading-relaxed text-slate">
            Pacts are on testnet and the contract has not had an outside audit yet.
          </p>
        </div>
        <ul className="divide-y divide-[var(--hairline)] self-start rounded-card border border-hairline bg-paper">
          {PROOF.map((p) => (
            <li key={p.title}>
              <a
                href={p.href}
                target="_blank"
                rel="noreferrer"
                className={`group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 rounded-card p-5 transition hover:bg-mist sm:p-6 ${FOCUS}`}
              >
                <span className="text-[17px] font-bold text-ink">{p.title}</span>
                <ArrowUpRight size={20} aria-hidden className="text-accent transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                <span className="col-span-2 text-[14px] text-slate">
                  {p.body} <span className="mono whitespace-nowrap text-accent">{p.ref}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
