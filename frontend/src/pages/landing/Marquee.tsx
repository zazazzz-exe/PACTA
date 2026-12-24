// §H: a slow, seamless brand strip. Purely decorative for screen readers (the
// phrases are already said elsewhere); pauses on hover; still with reduced motion.
const WORDS = [
  { text: 'Secure payments' },
  { text: 'Smart agreements', pact: true },
  { text: 'Stellar-powered' },
  { text: 'Transparent transactions' },
  { text: 'Protected payments', pact: true },
];

export function Marquee() {
  const run = (
    <div className="flex shrink-0 items-center">
      {WORDS.map(({ text, pact }) => (
        <span key={text} className="flex items-center">
          <span className="px-8 text-[22px] font-bold uppercase tracking-[0.12em] text-ink sm:text-[28px]">{text}</span>
          <span className={`h-2.5 w-2.5 rotate-45 rounded-[3px] ${pact ? 'bg-pact' : 'bg-accent'}`} />
        </span>
      ))}
    </div>
  );
  return (
    <div className="lp-marquee overflow-hidden border-y border-hairline bg-deep py-6" aria-hidden>
      <div className="lp-marquee-track flex w-max">
        {run}
        {run}
      </div>
    </div>
  );
}
