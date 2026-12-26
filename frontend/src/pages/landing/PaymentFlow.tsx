import type { CSSProperties } from 'react';
import { CheckCircle2, FileSignature, Handshake, ShieldCheck, User, Wallet, type LucideIcon } from 'lucide-react';
import { Reveal, SectionTitle } from './parts';

// Two real processes, side by side. In each, one light travels from the first
// step to the last, and every step flares as the light reaches it.
interface Node {
  icon: LucideIcon;
  title: string;
  detail: string;
}

const EVERYDAY: Node[] = [
  { icon: User, title: 'You', detail: 'Approve it in your own wallet' },
  { icon: Wallet, title: 'Stellar', detail: 'Settles the payment' },
  { icon: CheckCircle2, title: 'They get paid', detail: 'It arrives in seconds' },
];

const PROTECTED: Node[] = [
  { icon: User, title: 'You', detail: 'Create the Pact and deposit' },
  { icon: ShieldCheck, title: 'The contract', detail: 'Holds the money and their bond' },
  { icon: FileSignature, title: 'You approve', detail: 'When a milestone is delivered' },
  { icon: Handshake, title: 'They get paid', detail: 'For that milestone only' },
];

export function PaymentFlow() {
  return (
    <section id="flow" aria-labelledby="lp-flow-title" className="lp-wire lp-wash px-5 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <SectionTitle id="lp-flow-title" className="max-w-3xl">
          Pay right away, or pay as the work gets done.
        </SectionTitle>
        <div className="mt-12 grid gap-5">
          <Reveal>
            <Flow label="Send now" nodes={EVERYDAY} />
          </Reveal>
          <Reveal>
            <Flow label="Send as a Pact" nodes={PROTECTED} pact />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

const at = (i: number) => ({ '--i': i }) as CSSProperties;

function Flow({ label, nodes, pact = false }: { label: string; nodes: Node[]; pact?: boolean }) {
  return (
    <div className={`lp-card rounded-card p-6 sm:p-8 ${pact ? 'lp-flow-pact lp-lit-edge' : 'shadow-card'}`}>
      <h3 className={`text-[20px] font-bold tracking-tight ${pact ? 'lp-neon' : 'text-accent'}`}>{label}</h3>
      <ol className="mt-6 flex flex-col md:flex-row md:items-start">
        {nodes.map((n, i) => (
          <li key={n.title} className={`flex flex-col md:flex-row md:items-start ${i < nodes.length - 1 ? 'md:flex-1' : ''}`}>
            <div className="flex items-center gap-4 md:w-[150px] md:flex-col md:items-start md:gap-4">
              <span
                style={at(i)}
                className={`lp-node grid h-14 w-14 shrink-0 place-items-center rounded-pill ${pact ? 'bg-pact text-on-pact' : 'bg-accent text-on-accent'}`}
              >
                <n.icon size={24} aria-hidden />
              </span>
              <span>
                <span className="block text-[16px] font-bold text-ink">{n.title}</span>
                <span className="mt-0.5 block text-[14px] leading-snug text-slate">{n.detail}</span>
              </span>
            </div>
            {i < nodes.length - 1 && (
              <>
                <span aria-hidden className="lp-connector ml-[27px] h-9 w-0.5 md:hidden">
                  <span className="lp-light lp-light-y" style={at(i)} />
                </span>
                <span aria-hidden className="lp-connector mt-[27px] hidden h-0.5 flex-1 md:-ml-[82px] md:mr-3 md:block">
                  <span className="lp-light lp-light-x" style={at(i)} />
                </span>
              </>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
