import { Cube } from './Cube';
import { OpenAppCta, SectionTitle } from './parts';

// Closes on the brightest orange of the page: cubes rising out of a sunrise,
// under one clear action.
export function FinalCta() {
  return (
    <section aria-labelledby="lp-final-title" className="lp-wash px-5 pb-20 pt-4 sm:pb-28">
      <div className="lp-sunrise relative isolate mx-auto max-w-6xl overflow-hidden rounded-[32px] border border-pact-line/50 px-6 pb-48 pt-16 text-center sm:px-12 sm:pb-56 sm:pt-20">
        <Cube kind="ember" size={104} turn={-10} rise={20} seconds={10} className="-bottom-5 left-[14%] -z-10" />
        <Cube kind="glass" size={64} turn={14} rise={16} seconds={9} delay={-4} className="bottom-20 left-[6%] -z-10 hidden sm:block" />
        <Cube kind="ember" size={48} turn={16} rise={18} seconds={8} delay={-2} className="bottom-24 left-[46%] -z-10" />
        <Cube kind="ember" size={128} turn={12} rise={22} seconds={12} delay={-6} className="-bottom-8 right-[12%] -z-10 hidden sm:block" />
        <Cube kind="glass" size={56} turn={-12} rise={16} seconds={9} delay={-1} className="bottom-24 right-[8%] -z-10" />
        <SectionTitle id="lp-final-title" className="mx-auto max-w-3xl sm:!text-[60px]">
          Send your next payment with confidence.
        </SectionTitle>
        <div className="mt-8 flex justify-center">
          <OpenAppCta className="w-full max-w-xs sm:w-auto" />
        </div>
      </div>
    </section>
  );
}
