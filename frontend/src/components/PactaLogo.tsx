// The PACTA logo: the gradient cube with a white P, exactly as drawn. No glow,
// no recolor. Below about 28px use the simplified mark instead (public/pacta-icon.svg).
export function PactaLogo({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <img
      src="/brand/pacta-logo.png"
      alt=""
      width={36}
      height={36}
      draggable={false}
      className={`shrink-0 select-none object-contain ${className}`}
    />
  );
}
