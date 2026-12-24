import { Wallet } from 'lucide-react';
import { PactShield } from '../../components/home/PactShield';
import { PrimaryCta, Reveal, SecondaryCta } from './parts';

// §K: closing call to action. Flat card; the blue button is its only glow.
export function FinalCta({ onConnect, onHow }: { onConnect: () => void; onHow: () => void }) {
  return (
    <section aria-labelledby="lp-final-title" className="px-5 pb-24 pt-8 sm:pb-32">
      <div className="lp-card relative mx-auto max-w-6xl overflow-hidden rounded-[32px] px-6 py-20 text-center shadow-pop sm:px-12 sm:py-24">
        <Reveal className="relative">
          <span className="flex justify-center">
            <PactShield size={76} />
          </span>
          <h2 id="lp-final-title" className="mx-auto mt-8 max-w-3xl text-[40px] font-bold leading-[1.03] tracking-[-0.03em] text-ink sm:text-[64px]">
            Move money with <span className="text-pact">confidence.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[17px] leading-relaxed text-slate">
            Experience a simpler way to send payments and manage protected agreements.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <PrimaryCta onClick={onConnect}>
              <Wallet size={18} aria-hidden />
              Connect your wallet
            </PrimaryCta>
            <SecondaryCta onClick={onHow}>Explore how it works</SecondaryCta>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
