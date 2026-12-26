import { TESTNET } from '../../lib/networks';
import { FEES, FEES_MEASURED_ON } from './content';
import { FOCUS, SectionTitle } from './parts';

const STEPS = [
  { title: 'Connect your wallet', body: 'Use a Stellar wallet such as Freighter, xBull or Hana. There is no password to create.' },
  { title: 'Choose how to pay', body: 'Send now, convert, or protect the payment with a Pact. Pacts ask for a one-time ID check.' },
  { title: 'Follow the money', body: 'Every payment has a link to its public record on Stellar.' },
];

const fee = (n: number) => n.toFixed(4);

export function HowItWorks() {
  return (
    <section id="how" aria-labelledby="lp-how-title" className="lp-ember-side border-t border-hairline px-5 py-20 sm:py-28">
      <div className="mx-auto grid max-w-6xl gap-16 lg:grid-cols-2 lg:gap-20">
        <div>
          <SectionTitle id="lp-how-title">How it works</SectionTitle>
          <ol className="mt-10 space-y-9">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-5">
                <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-pill bg-accent text-[18px] font-bold text-on-accent">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-[20px] font-bold tracking-tight text-ink">{s.title}</h3>
                  <p className="mt-1 text-[16px] leading-relaxed text-slate">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div id="fees" aria-labelledby="lp-fees-title" role="region">
          <SectionTitle id="lp-fees-title">We cover the network fees.</SectionTitle>
          <p className="mt-5 text-[17px] leading-relaxed text-slate">
            On testnet, PACTA&apos;s relayer pays these for you, within daily limits. This is what each step of a Pact costs us.
          </p>
          <table className="mt-7 w-full text-left text-[16px]">
            <caption className="sr-only">Network fee for each step of a Pact, in XLM</caption>
            <thead>
              <tr className="border-b border-hairline-strong text-[14px] text-slate">
                <th scope="col" className="pb-3 font-semibold">Step</th>
                <th scope="col" className="pb-3 text-right font-semibold">Fee in XLM</th>
              </tr>
            </thead>
            <tbody>
              {FEES.map((f) => (
                <tr key={f.tx} className="border-b border-hairline">
                  <th scope="row" className="py-1 font-semibold text-ink">{f.step}</th>
                  <td className="py-1 text-right">
                    <a
                      href={`${TESTNET.explorerBase}/tx/${f.tx}`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${fee(f.xlm)} XLM, see the transaction for: ${f.step}`}
                      className={`mono inline-flex min-h-tap items-center text-accent underline decoration-accent-text/40 underline-offset-4 hover:decoration-current ${FOCUS}`}
                    >
                      {fee(f.xlm)}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-[14px] leading-relaxed text-slate">
            Measured on Stellar testnet on {FEES_MEASURED_ON}, from one Pact with three milestones. Fees change with network use.
          </p>
        </div>
      </div>
    </section>
  );
}
