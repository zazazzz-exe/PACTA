import { Phone, Reveal, SectionTitle } from './parts';

// The three everyday actions, shown with the app's real screens.
const SCREENS = [
  { screen: 'send', title: 'Send', body: 'Enter an address and an amount. Send it now, or protect it as a Pact.', alt: 'The Send screen, with a choice between Send now and Send protected' },
  { screen: 'receive', title: 'Receive', body: 'Show your QR code or share your address. Ask for an exact amount if you like.', alt: 'The Receive screen, with a QR code and a wallet address' },
  { screen: 'convert', title: 'Convert', body: 'Swap between assets such as XLM and USDC. You see the estimate before you agree.', alt: 'The Convert screen, set to change XLM into USDC' },
] as const;

export function Features() {
  return (
    <section id="features" aria-labelledby="lp-features-title" data-tour="how" className="lp-wash-money border-t border-hairline px-5 pt-20 sm:pt-28">
      <div className="mx-auto max-w-6xl">
        <SectionTitle id="lp-features-title" className="max-w-3xl">
          Everyday money stays simple.
        </SectionTitle>
        <ul className="mt-12 grid gap-12 md:grid-cols-3 md:gap-8">
          {SCREENS.map((s, i) => (
            <li key={s.title}>
              <Reveal delay={i * 0.08} className="flex h-full flex-col">
                <h3 className="text-[24px] font-bold tracking-tight text-accent">{s.title}</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-slate md:min-h-[5.2rem]">{s.body}</p>
                <div className="lp-phone-cut mt-6 h-[380px] overflow-hidden px-1">
                  <Phone screen={s.screen} height={968} alt={s.alt} className="mx-auto w-full max-w-[290px]" />
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
