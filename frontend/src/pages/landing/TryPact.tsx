import { useState } from 'react';
import { m } from 'framer-motion';
import { CalendarClock, Coins, Lock, ReceiptText, RotateCcw, type LucideIcon } from 'lucide-react';
import { EASE } from '../../components/motion/MotionProvider';
import { Cube } from './Cube';
import { FOCUS, SectionTitle } from './parts';

// A Pact to play with. It follows the escrow contract's real rules: equal
// milestones, one released per approval, the last release returns the bond, and
// after the deadline the sender takes back what is left plus the bond.
// Nothing here touches a wallet or the network.
const MILESTONES = ['Design', 'Build', 'Launch'];
const STEP = 4000;
const TOTAL = STEP * MILESTONES.length;
const BOND = 1500;
const peso = (n: number) => `₱${n.toLocaleString('en-US')}`;

const POINTS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Coins, title: 'You set the milestones', body: 'The payment is split evenly between them. Each approval releases one.' },
  { icon: Lock, title: 'They post a bond', body: 'A deposit from the person you pay. They get it back when the Pact is complete.' },
  { icon: CalendarClock, title: 'A deadline has your back', body: 'If the work stops, you can take back what was not released, plus the bond.' },
  { icon: ReceiptText, title: 'It is all on record', body: 'Every deposit and release is a Stellar transaction that anyone can look up.' },
];

// Below the card on small screens, beside it on wide ones.
const CUBES = [
  { size: 92, turn: -12, rise: 14, seconds: 10, className: 'lp-cube-small left-[14%] -bottom-[52px] xl:-left-[132px] xl:bottom-auto xl:top-10' },
  { size: 74, turn: 14, rise: 12, seconds: 9, delay: -4, className: 'lp-cube-small left-[45%] -bottom-[52px] xl:-right-[118px] xl:bottom-auto xl:left-auto xl:top-[42%]' },
  { size: 58, turn: -8, rise: 10, seconds: 8, delay: -2, className: 'lp-cube-small left-[76%] -bottom-[52px] xl:-left-[96px] xl:bottom-10' },
];

export function TryPact() {
  const [released, setReleased] = useState(0);
  const [refunded, setRefunded] = useState(false);
  const complete = released === MILESTONES.length;
  const over = complete || refunded;
  const paid = released * STEP;
  const back = refunded ? TOTAL - paid + BOND : 0;

  const restart = () => {
    setReleased(0);
    setRefunded(false);
  };

  const status = complete
    ? `Pact complete. The freelancer has ${peso(TOTAL)} and their bond back.`
    : refunded
      ? `The deadline passed, so you took back ${peso(back)}: the ${peso(TOTAL - paid)} not released, plus the bond.`
      : released === 0
        ? `Your ${peso(TOTAL)} and the freelancer's bond are locked in the contract. Nobody can spend them yet.`
        : `You approved ${MILESTONES[released - 1]}. ${peso(STEP)} went to the freelancer. The rest is still locked.`;

  const owner = (i: number): Place => (i < released ? 'freelancer' : refunded ? 'you' : 'contract');
  const bondOwner: Place = complete ? 'freelancer' : refunded ? 'you' : 'contract';
  const inPlace = (p: Place) => ({ bars: MILESTONES.map((_, i) => i).filter((i) => owner(i) === p), bond: bondOwner === p });

  return (
    <section id="pacts" aria-labelledby="lp-pacts-title" data-tour="proof" className="lp-wash-flip relative overflow-hidden px-5 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-3xl text-center">
          <SectionTitle id="lp-pacts-title">Try a Pact. Release the money yourself.</SectionTitle>
          <p className="mt-5 text-[17px] leading-relaxed text-slate">
            You hired a freelancer to make a website for {peso(TOTAL)}. Approve each part when you are happy with it.
          </p>
        </div>

        <div className="lp-vault relative isolate mx-auto mt-12 max-w-4xl">
          {/* One cube for each milestone: it lights up when the milestone is released. */}
          {MILESTONES.map((name, i) => (
            <Cube key={name} kind={i < released ? 'ember' : 'glass'} {...CUBES[i]} />
          ))}
        <div className="lp-card lp-lit-edge relative rounded-card p-5 sm:p-8">
          <span key={`${released}-${refunded}`} aria-hidden className={`pointer-events-none absolute inset-0 rounded-card ${released || refunded ? 'lp-flash' : ''}`} />
          <p className="text-[13px] font-semibold text-slate">Example only. No real or test money moves here.</p>

          <div className="mt-5 grid gap-3 md:grid-cols-[1fr_1.25fr_1fr]">
            <Party title="You" amountLabel="Back with you" amount={back} {...inPlace('you')} />
            <Party title="The contract" amountLabel="Locked" amount={over ? 0 : TOTAL - paid} vault {...inPlace('contract')} />
            <Party title="The freelancer" amountLabel="Paid" amount={paid} {...inPlace('freelancer')} />
          </div>

          <p aria-live="polite" className="mt-6 min-h-[3.25rem] text-[16px] font-semibold leading-relaxed text-ink">
            {status}
          </p>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            {over ? (
              <button
                type="button"
                onClick={restart}
                className={`inline-flex h-14 items-center justify-center gap-2 rounded-pill border border-hairline-strong bg-mist px-7 text-[16px] font-bold text-ink transition active:scale-[0.97] ${FOCUS}`}
              >
                <RotateCcw size={18} aria-hidden />
                Start over
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setReleased(released + 1)}
                  className={`inline-flex h-14 items-center justify-center rounded-pill bg-pact px-7 text-[16px] font-bold text-on-pact shadow-glow-pact transition hover:bg-pact-deep active:scale-[0.97] ${FOCUS}`}
                >
                  Release {MILESTONES[released]}
                </button>
                <button
                  type="button"
                  onClick={() => setRefunded(true)}
                  className={`inline-flex h-14 items-center justify-center rounded-pill border border-hairline-strong px-7 text-[16px] font-bold text-ink transition hover:bg-mist active:scale-[0.97] ${FOCUS}`}
                >
                  What if the work stops?
                </button>
              </>
            )}
          </div>
        </div>
        </div>

        <ul className="mt-16 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {POINTS.map(({ icon: Icon, title, body }) => (
            <li key={title}>
              <Icon size={24} aria-hidden className="text-pact-line" />
              <h3 className="mt-3 text-[16px] font-bold text-ink">{title}</h3>
              <p className="mt-1 text-[14px] leading-relaxed text-slate">{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

type Place = 'you' | 'contract' | 'freelancer';

const MOVE = { layout: { duration: 0.65, ease: EASE } } as const;

function Party({ title, amountLabel, amount, bars, bond, vault = false }: { title: string; amountLabel: string; amount: number; bars: number[]; bond: boolean; vault?: boolean }) {
  return (
    <div className={`rounded-tile border p-4 ${vault ? 'border-pact-line/60 bg-pact-soft' : 'border-hairline bg-deep'}`}>
      <div className="flex items-baseline justify-between gap-2 md:block">
        <h3 className="text-[15px] font-bold text-ink">{title}</h3>
        <p className="md:mt-1">
          <span className="text-[13px] text-slate">{amountLabel} </span>
          <span className="text-[17px] font-bold tabular-nums text-ink md:block md:text-[24px]">{peso(amount)}</span>
        </p>
      </div>
      {/* The bars and the bond slide between the three places. */}
      <div className="mt-3 grid min-h-[36px] grid-cols-4 gap-1.5 md:min-h-[176px] md:grid-cols-1 md:content-start">
        {bars.map((i) => (
          <m.span
            key={i}
            layoutId={`lp-milestone-${i}`}
            transition={MOVE}
            className="lp-lit relative z-10 flex h-9 items-center justify-center rounded-[10px] bg-pact text-[13px] font-bold text-on-pact"
          >
            {MILESTONES[i]}
          </m.span>
        ))}
        {bond && (
          <m.span
            layoutId="lp-bond"
            transition={MOVE}
            className="relative z-10 flex h-9 items-center justify-center rounded-[10px] border-2 border-pact-line bg-paper text-[13px] font-bold text-pact"
          >
            Bond
          </m.span>
        )}
      </div>
    </div>
  );
}
