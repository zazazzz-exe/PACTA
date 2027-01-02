import {
  StellarWalletsKit,
  WalletNetwork,
  FREIGHTER_ID,
  FreighterModule,
  xBullModule,
  HanaModule,
  type ISupportedWallet,
} from '@creit.tech/stellar-wallets-kit';
import { getActiveNetwork } from './activeNetwork';
import { openPasskeyWallet } from './passkey/wallet';

// The kit modal lists only wallets that support signMessage, because the whole
// KYC / linked-identity ownership proof signs a challenge message. Albedo,
// Lobstr, Rabet, and WalletConnect do NOT implement signMessage in this kit and
// would fail the ownership challenge, so they are deliberately excluded. xBull is
// web-based (no extension install), making it the easy SECOND wallet for testing
// linked identity. Freighter is the default selection.
//
// Lazily constructed: the StellarWalletsKit constructor touches browser-only
// globals (`window`), which is a hazard at module-import time in tests/SSR.
// Construct it on first use instead of at module scope.
let _kit: StellarWalletsKit | null = null;
let _kitNetwork: WalletNetwork | null = null;

// The wallet id the app is currently connected/acting as, so the link flow can
// temporarily switch to another wallet and then restore this one.
let _selectedWalletId: string = FREIGHTER_ID;

// Map active network passphrase to the WalletNetwork enum the kit expects.
function kitNetwork(): WalletNetwork {
  const net = getActiveNetwork();
  return net.key === 'public' ? WalletNetwork.PUBLIC : WalletNetwork.TESTNET;
}

// The kit's network is fixed at construction (v1.9.5 exposes no setNetwork), and
// the first construction happens during connect, BEFORE the wallet has told us
// which network it is on. Left alone the kit would stay pinned to the default
// (testnet) for the whole session, so a mainnet wallet would be handed testnet
// defaults. Rebuilding on a network change is the supported repoint: the
// constructor only writes the kit's shared store, and the connected address
// lives in that same store, so nothing is lost.
export function getKit(): StellarWalletsKit {
  const network = kitNetwork();
  if (!_kit || _kitNetwork !== network) {
    _kit = new StellarWalletsKit({
      network,
      selectedWalletId: _selectedWalletId,
      modules: [new FreighterModule(), new xBullModule(), new HanaModule()],
    });
    _kitNetwork = network;
  }
  return _kit;
}

export async function connectWallet(): Promise<string> {
  return new Promise((resolve, reject) => {
    getKit().openModal({
      onWalletSelected: async (option: ISupportedWallet) => {
        try {
          getKit().setWallet(option.id);
          _selectedWalletId = option.id;
          const { address } = await getKit().getAddress();
          resolve(address);
        } catch (e) {
          reject(e);
        }
      },
      onClosed: (err?: Error) => {
        if (err) reject(err);
      },
    });
  });
}

// The wallet id currently selected in the kit (the connected wallet).
export function currentSelectedWalletId(): string {
  return _selectedWalletId;
}

const WALLET_NAMES: Record<string, string> = {
  freighter: 'Freighter',
  xbull: 'xBull',
  hana: 'Hana',
};

// Friendly name of the currently-connected wallet app (for display).
export function currentWalletName(): string {
  if (openPasskeyWallet()) return 'your passkey';
  return WALLET_NAMES[_selectedWalletId] ?? 'your wallet';
}

// Open the wallet picker to choose a DIFFERENT wallet to link, returning its id
// + address. This switches the kit's active wallet to the chosen one so the
// caller can sign with it; the caller MUST call restoreSelectedWallet afterward
// to switch back to the connected wallet. Rejects if the user closes the modal.
export async function pickWalletForLink(): Promise<{ id: string; address: string }> {
  return new Promise((resolve, reject) => {
    let settled = false;
    getKit().openModal({
      onWalletSelected: async (option: ISupportedWallet) => {
        settled = true;
        try {
          getKit().setWallet(option.id);
          const { address } = await getKit().getAddress();
          resolve({ id: option.id, address });
        } catch (e) {
          reject(e);
        }
      },
      onClosed: (err?: Error) => {
        if (!settled) reject(err ?? new Error('cancelled'));
      },
    });
  });
}

// Switch the kit back to a previously-selected wallet (after a link temporarily
// selected another). Does not change _selectedWalletId, which still tracks the
// connected wallet.
export function restoreSelectedWallet(id: string): void {
  getKit().setWallet(id);
}

// Best-effort read of the wallet's current network passphrase. Returns null if
// the connected wallet/module does not expose it, so callers can treat unknown
// as "do not block" rather than failing closed.
export async function getWalletNetworkPassphrase(): Promise<string | null> {
  try {
    const n = (await getKit().getNetwork()) as { networkPassphrase?: string } | undefined;
    return n?.networkPassphrase ?? null;
  } catch {
    return null;
  }
}

// Adapter consumed by the generated bindings' `signTransaction` option.
export async function signTransaction(
  xdr: string,
  opts?: { networkPassphrase?: string; address?: string },
) {
  const { signedTxXdr, signerAddress } = await getKit().signTransaction(xdr, {
    networkPassphrase: opts?.networkPassphrase ?? getActiveNetwork().passphrase,
    address: opts?.address,
  });
  return { signedTxXdr, signerAddress };
}

// Sign an arbitrary message to prove wallet ownership for the KYC layer. This is
// NOT a transaction: it authorizes nothing and moves no funds. The server issues
// the exact message (a one-time challenge) and verifies the returned signature
// against `address`. Freighter has returned the signature as a base64 string in
// some versions and as raw bytes in others, so we normalize to base64 here.
export async function signMessage(
  message: string,
  opts?: { address?: string },
): Promise<{ signedMessage: string; signerAddress?: string }> {
  const res = (await getKit().signMessage(message, {
    networkPassphrase: getActiveNetwork().passphrase,
    address: opts?.address,
  })) as { signedMessage: unknown; signerAddress?: string };
  return {
    signedMessage: toBase64(res.signedMessage),
    signerAddress: res.signerAddress,
  };
}

// Normalize a signature the wallet may hand back as a base64 string, a
// Uint8Array/Buffer, an ArrayBuffer, or a plain byte array — always to base64.
function toBase64(value: unknown): string {
  if (typeof value === 'string') return value; // already base64 from the wallet
  let bytes: Uint8Array | null = null;
  if (value instanceof Uint8Array) bytes = value;
  else if (value instanceof ArrayBuffer) bytes = new Uint8Array(value);
  else if (Array.isArray(value)) bytes = Uint8Array.from(value as number[]);
  else if (value && typeof value === 'object' && Array.isArray((value as { data?: number[] }).data)) {
    bytes = Uint8Array.from((value as { data: number[] }).data);
  }
  if (!bytes) throw new Error('Unrecognized signature format from wallet');
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}
