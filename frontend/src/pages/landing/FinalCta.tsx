import { OpenAppCta, SectionTitle } from './parts';

// Closes on the brightest orange of the page: a sunrise under one clear action.
export function FinalCta() {
  return (
    <section aria-labelledby="lp-final-title" className="px-5 pb-20 pt-4 sm:pb-28">
      <div className="lp-sunrise mx-auto max-w-6xl overflow-hidden rounded-[32px] border border-pact-line/50 px-6 pb-48 pt-16 text-center sm:px-12 sm:pb-56 sm:pt-20">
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
