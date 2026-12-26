import { useEffect } from 'react';
import { useWallet } from '../hooks/useWallet';
import { useTour } from '../components/Tour';
import { landingSteps } from '../lib/tours';
import { seenTour, markTourSeen } from '../lib/tourSeen';
import { navigate } from '../lib/router';
import { LandingNav } from './landing/LandingNav';
import { Hero } from './landing/Hero';
import { PaymentFlow } from './landing/PaymentFlow';
import { TryPact } from './landing/TryPact';
import { UseCases } from './landing/UseCases';
import { Features } from './landing/Features';
import { Trust } from './landing/Trust';
import { HowItWorks } from './landing/HowItWorks';
import { Instaward } from './landing/Instaward';
import { Team } from './landing/Team';
import { Faq } from './landing/Faq';
import { FinalCta } from './landing/FinalCta';
import { LandingFooter } from './landing/LandingFooter';
import { MobileOpenApp } from './landing/MobileOpenApp';
import './landing/landing.css';

// Public landing page. Same tokens and the same light or dark theme as the app,
// with a brighter orange (the .lp wrapper). Built into static HTML at build time
// (scripts/prerender.mjs), so its first render must not depend on the browser.
// Renders its own nav and footer; App hides the app's on this route.
export function Landing() {
  const { address, connect, connecting } = useWallet();
  const { start } = useTour();

  useEffect(() => {
    if (address) navigate('/home');
  }, [address]);

  useEffect(() => {
    if (address || seenTour('landing')) return;
    const t = setTimeout(() => {
      markTourSeen('landing');
      start(landingSteps);
    }, 1200);
    return () => clearTimeout(t);
  }, [address, start]);

  return (
    <div className="lp min-h-screen">
      <LandingNav onConnect={() => void connect()} onHelp={() => start(landingSteps)} connecting={connecting} />
      <div id="lp-main">
        <Hero />
        <PaymentFlow />
        <TryPact />
        <UseCases />
        <Features />
        <Trust />
        <HowItWorks />
        <Instaward />
        <Team />
        <Faq />
        <FinalCta />
      </div>
      <LandingFooter />
      <MobileOpenApp />
    </div>
  );
}
