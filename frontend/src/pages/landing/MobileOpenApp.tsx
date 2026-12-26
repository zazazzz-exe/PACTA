import { useEffect, useState } from 'react';
import { OpenAppCta } from './parts';

// Phones only: "Open app" stays within reach once the hero has scrolled away.
export function MobileOpenApp() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const hero = document.getElementById('top');
    if (!hero) return;
    const io = new IntersectionObserver(([e]) => setVisible(!e.isIntersecting));
    io.observe(hero);
    return () => io.disconnect();
  }, []);
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-20 border-t border-hairline bg-canvas/90 px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md transition-transform duration-300 sm:hidden ${
        visible ? '' : 'invisible translate-y-full'
      }`}
    >
      <OpenAppCta className="!h-12 w-full" />
    </div>
  );
}
