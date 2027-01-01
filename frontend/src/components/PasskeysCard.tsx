import { useCallback, useEffect, useState } from 'react';
import { Fingerprint, Loader2, Plus, X } from 'lucide-react';
import { useWallet } from '../hooks/useWallet';
import { addPasskey, removePasskey } from '../lib/passkey/passkeys';
import { MAX_PASSKEYS, openPasskeyWallet, readWallet, type Signer } from '../lib/passkey/wallet';
import { sameBytes, toBase64Url } from '../lib/passkey/webauthn';
import { friendlyError } from '../lib/errors';
import { t } from '../lib/strings';
import { Button } from './ui/Button';
import { ConfirmDialog } from './ConfirmDialog';
import { usePasskeyAction } from './ConnectSheet';

// Profile: the passkeys that can open this wallet, read from the network.
export function PasskeysCard() {
  const { disconnect } = useWallet();
  const wallet = openPasskeyWallet();
  const address = wallet?.address;
  const [signers, setSigners] = useState<Signer[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Signer | null>(null);
  const { busy, error, run } = usePasskeyAction();

  const load = useCallback(async () => {
    if (!address) return;
    try {
      const list = await readWallet(address);
      setSigners(list);
      setLoadError(list ? null : t('passkey.cardError'));
    } catch (e) {
      setLoadError(friendlyError(e));
    }
  }, [address]);
  useEffect(() => void load(), [load]);

  if (!wallet) return null;
  const isCurrent = (s: Signer) => sameBytes(s.credentialId, wallet.credentialId);

  return (
    <div className="rounded-card border border-hairline bg-paper p-4">
      <h2 className="text-[13px] font-semibold uppercase tracking-wider text-slate">{t('passkey.cardTitle')}</h2>
      <p className="mt-1 text-[13px] text-slate">{t(signers?.length === 1 ? 'passkey.cardOnlyOne' : 'passkey.cardBody')}</p>

      {!signers && !loadError && <div className="mt-3 h-12 animate-pulse rounded-control bg-mist" />}
      {signers && (
        <ul className="mt-3 space-y-2">
          {signers.map((s, i) => (
            <li key={toBase64Url(s.credentialId)} className="flex min-h-[52px] items-center gap-2.5 rounded-control border border-hairline bg-canvas px-3 py-1">
              <Fingerprint size={18} className="shrink-0 text-accent" aria-hidden />
              <span className="flex-1 text-[14px] text-ink">{t('passkey.item', { n: i + 1 })}</span>
              {isCurrent(s) && <span className="text-[12px] text-slate">{t('passkey.inUse')}</span>}
              {signers.length > 1 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setRemoving(s)}
                  aria-label={t('passkey.remove', { n: i + 1 })}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-pill text-slate hover:bg-mist hover:text-refund disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <X size={16} aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {signers && signers.length < MAX_PASSKEYS && (
        <Button size="sm" variant="secondary" className="mt-3" disabled={busy} onClick={() => void run(addPasskey, () => void load())}>
          {busy && !removing ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Plus size={16} aria-hidden />}{' '}
          {t(busy && !removing ? 'passkey.adding' : 'passkey.add')}
        </Button>
      )}
      {(error ?? loadError) && (
        <p role="alert" className="mt-2 text-[13px] text-refund">
          {error ?? loadError}
        </p>
      )}

      <ConfirmDialog
        open={removing !== null}
        title={t('passkey.removeTitle')}
        description={t(removing && isCurrent(removing) ? 'passkey.removeBodyCurrent' : 'passkey.removeBody')}
        confirmLabel={t('passkey.removeConfirm')}
        variant="danger"
        busy={busy}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          const s = removing!;
          const signedOut = isCurrent(s);
          void run(() => removePasskey(s.credentialId), () => (signedOut ? disconnect() : void load())).finally(() => setRemoving(null));
        }}
      />
    </div>
  );
}
