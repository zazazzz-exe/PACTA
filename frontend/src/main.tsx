import { StrictMode, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { MotionProvider } from './components/motion/MotionProvider';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { Buffer } from 'buffer';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './index.css';
import App from './App';
import { TourProvider } from './components/Tour';
import { WalletContext, type WalletState } from './hooks/useWallet';
import { connectWallet, getWalletNetworkPassphrase, getKit } from './lib/wallet';
import { closePasskeyWallet, openPasskeyWallet, signIn, signUp } from './lib/passkey/wallet';
import { TESTNET } from './lib/networks';
import { navigate, parseHash } from './lib/router';
import { proveOwnership, provePasskey, requestChallenge, fetchKycStatus, type KycStatus } from './lib/kycClient';
import { friendlyError } from './lib/errors';
import { setActiveNetworkFromPassphrase, isSupportedNetwork } from './lib/activeNetwork';

// Some @stellar/stellar-sdk code paths expect a global Buffer in the browser.
(globalThis as unknown as { Buffer: typeof Buffer }).Buffer =
  (globalThis as unknown as { Buffer?: typeof Buffer }).Buffer || Buffer;

// Auto-lock the session after this much inactivity (security on shared phones).
const IDLE_LIMIT_MS = 15 * 60 * 1000;

// How often to re-read the wallet's network while connected. Wallets have their
// own network picker and emit no event we can subscribe to, so the only way to
// notice a mid-session switch is to ask.
const NETWORK_POLL_MS = 10 * 1000;

function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [offerBackup, setOfferBackup] = useState(false);
  const [network, setNetwork] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [lockNotice, setLockNotice] = useState<string | null>(null);
  const [kycStatus, setKycStatus] = useState<KycStatus>('unknown');
  const [kycLoading, setKycLoading] = useState(false);
  const idleTimer = useRef<number | undefined>(undefined);

  const disconnect = useCallback(() => {
    if (openPasskeyWallet()) {
      closePasskeyWallet();
    } else {
      try {
        void getKit().disconnect();
      } catch {
        /* noop */
      }
    }
    setConnectOpen(false);
    setOfferBackup(false);
    setAddress(null);
    setNetwork(null);
    setConnectError(null);
    setKycStatus('unknown');
    setKycLoading(false);
  }, []);

  const connect = useCallback(() => {
    setLockNotice(null);
    setConnectError(null);
    setConnectOpen(true);
  }, []);

  const closeConnect = useCallback(() => {
    setConnectOpen(false);
    setConnectError(null);
    setOfferBackup(false);
  }, []);

  const connectPasskey = useCallback(async (mode: 'create' | 'signin' | 'any') => {
    setConnecting(true);
    setConnectError(null);
    try {
      let nonce = '';
      const challenge = async (addr: string) => {
        const c = await requestChallenge(addr);
        nonce = c.nonce;
        return c.challenge;
      };
      const wallet: Awaited<ReturnType<typeof signIn>> =
        mode === 'create' ? await signUp() : await signIn({ any: mode === 'any', challenge });
      // Passkey wallets live on testnet, whatever an extension was set to before.
      setActiveNetworkFromPassphrase(TESTNET.passphrase);
      setNetwork(TESTNET.passphrase);
      setAddress(wallet.address);
      if (parseHash().name !== 'verify') navigate('/home');
      if (mode === 'create') setOfferBackup(true);
      else setConnectOpen(false);
      // A new wallet, or one opened with another passkey, confirms later: on the
      // first screen that needs it, with a button (components/ConfirmWallet).
      if (wallet.proof) {
        setKycLoading(true);
        try {
          setKycStatus(await provePasskey(wallet.address, nonce, wallet.proof));
        } catch (e) {
          console.warn('KYC unavailable:', friendlyError(e));
        } finally {
          setKycLoading(false);
        }
      }
    } catch (e) {
      const msg = friendlyError(e);
      console.warn('Passkey:', msg);
      setConnectError(msg);
    } finally {
      setConnecting(false);
    }
  }, []);

  const connectExternal = useCallback(async () => {
    setConnecting(true);
    setLockNotice(null);
    setConnectError(null);
    setConnectOpen(false); // the wallet list opens in its own window
    try {
      const addr = await connectWallet();
      const passphrase = await getWalletNetworkPassphrase();
      setActiveNetworkFromPassphrase(passphrase);
      setAddress(addr);
      setNetwork(passphrase);
      // Someone who is verifying (or just came back from it) stays on that page.
      if (parseHash().name !== 'verify') navigate('/home');
      // Prove wallet ownership for the KYC layer, then load status. A failure
      // here (backend not configured, or the user declines the signature) must
      // not break the connection: the app stays usable and only money actions
      // gate on 'verified'.
      setKycLoading(true);
      try {
        setKycStatus(await proveOwnership(addr));
      } catch (e) {
        console.warn('KYC unavailable:', friendlyError(e));
        setKycStatus('unknown');
      } finally {
        setKycLoading(false);
      }
    } catch (e) {
      // Surface the failure so the user knows why the connection did not
      // complete (e.g. the wallet extension is not reachable or was declined),
      // instead of silently doing nothing.
      const msg = friendlyError(e);
      console.warn('Wallet connect:', msg);
      setConnectError(msg);
      setConnectOpen(true);
    } finally {
      setConnecting(false);
    }
  }, []);

  const confirmWallet = useCallback(async () => {
    if (!address) return;
    const status = await proveOwnership(address);
    if (status === 'unknown') throw new Error('We could not read your verification status. Please try again.');
    setKycStatus(status);
  }, [address]);

  const refreshKyc = useCallback(async () => {
    setKycLoading(true);
    try {
      setKycStatus((await fetchKycStatus()).kycStatus);
    } catch (e) {
      console.warn('KYC status:', friendlyError(e));
    } finally {
      setKycLoading(false);
    }
  }, []);

  // Inactivity auto-lock. Any user activity resets the countdown.
  useEffect(() => {
    if (!address) return;
    const reset = () => {
      window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => {
        disconnect();
        setLockNotice('Disconnected after 15 minutes of inactivity to keep your wallet safe.');
      }, IDLE_LIMIT_MS);
    };
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    reset();
    return () => {
      window.clearTimeout(idleTimer.current);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [address, disconnect]);

  // Follow the wallet if it changes network mid-session. Without this the app
  // keeps using the network read at connect time, so a user who switches to
  // mainnet in their extension would still be pointed at testnet Horizon and
  // sign with the testnet passphrase. Everything network-dependent (balances,
  // activity, the adapter, the signing passphrase, the Pact gate) reads the
  // active network, so updating it here repoints the whole app.
  useEffect(() => {
    if (!address || openPasskeyWallet()) return;
    let cancelled = false;

    const check = async () => {
      if (cancelled || document.hidden) return;
      const passphrase = await getWalletNetworkPassphrase();
      // null means the wallet would not tell us. Treat unknown as "no change"
      // rather than dropping back to the default network.
      if (cancelled || passphrase == null) return;
      setActiveNetworkFromPassphrase(passphrase);
      setNetwork((prev) => (prev === passphrase ? prev : passphrase));
    };

    const id = window.setInterval(check, NETWORK_POLL_MS);
    const onWake = () => void check();
    window.addEventListener('focus', onWake);
    document.addEventListener('visibilitychange', onWake);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      window.removeEventListener('focus', onWake);
      document.removeEventListener('visibilitychange', onWake);
    };
  }, [address]);

  const networkOk = network == null || isSupportedNetwork(network);

  const value: WalletState = {
    address,
    network,
    networkOk,
    connecting,
    connect,
    connectOpen,
    closeConnect,
    connectPasskey,
    connectExternal,
    offerBackup,
    disconnect,
    connectError,
    clearConnectError: () => setConnectError(null),
    lockNotice,
    clearLockNotice: () => setLockNotice(null),
    kycStatus,
    kycLoading,
    confirmWallet,
    refreshKyc,
  };
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

// The landing page arrives as finished HTML (scripts/prerender.mjs) and is taken
// over in place. Every other route starts from an empty root.
const container = document.getElementById('root')!;
const takeOver = container.hasAttribute('data-prerendered') && parseHash().name === 'landing';
if (!takeOver) container.replaceChildren();
document.getElementById('splash')?.remove();
document.documentElement.removeAttribute('data-boot');

const root: Pick<Root, 'render'> = takeOver
  ? { render: (tree) => void hydrateRoot(container, tree) }
  : createRoot(container);

// Dev-only design gallery (#/design on the Vite dev server). import.meta.env.DEV
// is false in production builds, so this branch and its import are removed.
if (import.meta.env.DEV && window.location.hash === '#/design') {
  void import('./pages/DesignGallery').then(({ DesignGallery }) =>
    root.render(
      <StrictMode>
        <MotionProvider>
          <DesignGallery />
        </MotionProvider>
      </StrictMode>,
    ),
  );
} else if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('preview')) {
  // Dev-only read-only preview (e.g. /?preview#/home): renders the real app as if
  // the testnet READ_SOURCE account were connected, so screens can be reviewed and
  // screenshotted without a wallet extension. Nothing can be signed. Stripped
  // from production builds.
  void import('./lib/config').then(({ READ_SOURCE }) => {
    const preview: WalletState = {
      address: READ_SOURCE,
      network: 'Test SDF Network ; September 2015',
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
    root.render(
      <StrictMode>
        <WalletContext.Provider value={preview}>
          <TourProvider>
            <MotionProvider>
              <App />
            </MotionProvider>
          </TourProvider>
        </WalletContext.Provider>
      </StrictMode>,
    );
  });
} else {
  root.render(
    <StrictMode>
      <WalletProvider>
        <TourProvider>
          <MotionProvider>
            <App />
          </MotionProvider>
        </TourProvider>
      </WalletProvider>
      <Analytics />
      <SpeedInsights />
    </StrictMode>,
  );
}
