// The Pact shield: a flat orange shield with a check and three milestone dots.
// Decorative (aria-hidden). Orange means "this is about a Pact".
export function PactShield({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="shrink-0 fill-pact">
      <path d="M32 5l21 8.4v15.4c0 13.6-9 24.6-21 30.2C20 53.4 11 42.4 11 28.8V13.4L32 5z" />
      <g className="fill-on-pact stroke-on-pact">
        <path d="M23.5 29.5l6 6 11.5-12.5" fill="none" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="24" cy="45" r="2" stroke="none" />
        <circle cx="32" cy="48" r="2" stroke="none" />
        <circle cx="40" cy="45" r="2" stroke="none" fillOpacity="0.5" />
      </g>
    </svg>
  );
}
