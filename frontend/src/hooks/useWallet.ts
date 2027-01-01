import { createContext, useContext } from 'react';
import type { KycStatus } from '../lib/kycClient';

export interface WalletState {
  address: string | null;
  /** Wallet-reported network passphrase, or null if it could not be determined. */
  network: string | null;
  /** True when the wallet is on a supported network (testnet or mainnet), or when the network is unknown. */
  networkOk: boolean;
  connecting: boolean;
  /** Opens the sign-in sheet (components/ConnectSheet). */
  connect: () => void;
  connectOpen: boolean;
  closeConnect: () => void;
  /** Create a passkey wallet, sign in to the remembered one, or pick any passkey. */
  connectPasskey: (mode: 'create' | 'signin' | 'any') => Promise<void>;
  /** Connect Freighter, xBull or Hana. */
  connectExternal: () => Promise<void>;
  /** True right after a new passkey wallet: the sheet offers a backup passkey. */
  offerBackup: boolean;
  disconnect: () => void;
  /** Set when a wallet connection attempt fails; shown to the user so they know why. */
  connectError: string | null;
  clearConnectError: () => void;
  /** Set when the session was auto-locked for inactivity; shown as a notice. */
  lockNotice: string | null;
  clearLockNotice: () => void;
  /** KYC status of the connected wallet; 'unknown' until established this session. */
  kycStatus: KycStatus;
  /** True while proving ownership / loading status. */
  kycLoading: boolean;
  /** Prove this wallet is yours again (one signature) and load its KYC status. */
  confirmWallet: () => Promise<void>;
  /** Re-read KYC status using the existing session cookie. */
  refreshKyc: () => Promise<void>;
}

export const WalletContext = createContext<WalletState | null>(null);

export function useWallet(): WalletState {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used within WalletProvider');
  return ctx;
}
