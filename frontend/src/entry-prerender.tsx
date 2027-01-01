import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';
import { TourProvider } from './components/Tour';
import { MotionProvider } from './components/motion/MotionProvider';
import { WalletContext, type WalletState } from './hooks/useWallet';

// Build-time only (scripts/prerender.mjs): renders the landing page to HTML as a
// signed-out visitor sees it. main.tsx hydrates the same tree in the browser.
const signedOut: WalletState = {
  address: null,
  network: null,
  networkOk: true,
  connecting: false,
  connect: () => {},
  connectOpen: false,
  closeConnect: () => {},
  connectPasskey: async () => {},
  connectExternal: async () => {},
  offerBackup: false,
  disconnect: () => {},
  connectError: null,
  clearConnectError: () => {},
  lockNotice: null,
  clearLockNotice: () => {},
  kycStatus: 'unknown',
  kycLoading: false,
  confirmWallet: async () => {},
  refreshKyc: async () => {},
};

export function render(): string {
  return renderToString(
    <StrictMode>
      <WalletContext.Provider value={signedOut}>
        <TourProvider>
          <MotionProvider>
            <App />
          </MotionProvider>
        </TourProvider>
      </WalletContext.Provider>
    </StrictMode>,
  );
}
