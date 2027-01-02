import { useState } from 'react';
import { Fingerprint, Loader2 } from 'lucide-react';
import { useWallet } from '../hooks/useWallet';
import { friendlyError } from '../lib/errors';
import { isContractAddress } from '../lib/format';
import { t } from '../lib/strings';
import { Button, type ButtonSize } from './ui/Button';

// One signature that proves the open wallet is yours and starts a session, for screens
// that need one (identity check, pay by phone). It moves no funds.
export function ConfirmWallet({ size = 'md', onDone }: { size?: ButtonSize; onDone?: () => void }) {
  const { address, confirmWallet } = useWallet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await confirmWallet();
      onDone?.();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button size={size} onClick={() => void confirm()} disabled={busy}>
        {busy ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <Fingerprint size={18} aria-hidden />}
        {t(address && isContractAddress(address) ? 'confirm.passkey' : 'confirm.wallet')}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-[13px] text-refund">
          {error}
        </p>
      )}
    </div>
  );
}
