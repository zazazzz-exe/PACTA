import { useCallback, useState } from 'react';
import { Fingerprint, KeyRound, Loader2, Plus, Wallet } from 'lucide-react';
import { useWallet } from '../hooks/useWallet';
import { addPasskey } from '../lib/passkey/passkeys';
import { savedWallet } from '../lib/passkey/store';
import { friendlyError } from '../lib/errors';
import { shortAddr } from '../lib/format';
import { t } from '../lib/strings';
import { Button } from './ui/Button';
import { Sheet } from './ui/Sheet';

// Sign up or sign in. A passkey wallet is the default; an existing Stellar wallet is
// the other way in. After a new wallet is made, the same sheet offers a backup passkey.

export function ConnectSheet() {
  const { connectOpen, closeConnect, offerBackup } = useWallet();
  return (
    <Sheet open={connectOpen} onClose={closeConnect} title={t(offerBackup ? 'passkey.backupTitle' : 'passkey.sheetTitle')}>
      {offerBackup ? <Backup /> : <Choose />}
    </Sheet>
  );
}

function ErrorText({ children }: { children: string }) {
  return (
    <p role="alert" className="rounded-tile bg-refund-tint px-3 py-2 text-[13px] text-refund-deep">
      {children}
    </p>
  );
}

function Choose() {
  const { connecting, connectError, connectPasskey, connectExternal } = useWallet();
  const [chosen, setChosen] = useState<string | null>(null);
  // Read on every open: another tab or a removed passkey may have changed it.
  const saved = savedWallet();
  const returning = saved && !saved.pending ? saved : null;
  const go = (mode: 'create' | 'signin' | 'any') => {
    setChosen(mode);
    void connectPasskey(mode);
  };
  const icon = (mode: string, Icon: typeof Plus) =>
    connecting && chosen === mode ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <Icon size={18} aria-hidden />;

  return (
    <div className="space-y-3">
      <p className="text-[14px] text-slate">
        {returning ? t('passkey.welcomeBack', { address: shortAddr(returning.address) }) : t('passkey.intro')}
      </p>
      {connectError && <ErrorText>{connectError}</ErrorText>}

      {returning ? (
        <>
          <Button className="w-full" disabled={connecting} onClick={() => go('signin')}>
            {icon('signin', Fingerprint)} {t('passkey.signIn')}
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button size="sm" variant="secondary" disabled={connecting} onClick={() => go('any')}>
              {icon('any', KeyRound)} {t('passkey.signInAny')}
            </Button>
            <Button size="sm" variant="secondary" disabled={connecting} onClick={() => go('create')}>
              {icon('create', Plus)} {t('passkey.createNew')}
            </Button>
          </div>
        </>
      ) : (
        <>
          <Button className="w-full" disabled={connecting} onClick={() => go('create')}>
            {icon('create', Fingerprint)} {t(connecting && chosen === 'create' ? 'passkey.creating' : 'passkey.create')}
          </Button>
          <Button className="w-full" variant="secondary" disabled={connecting} onClick={() => go('any')}>
            {icon('any', KeyRound)} {t('passkey.signInExisting')}
          </Button>
        </>
      )}

      <div className="border-t border-card pt-3">
        <Button className="w-full" variant="ghost" disabled={connecting} onClick={() => void connectExternal()}>
          <Wallet size={18} aria-hidden /> {t('passkey.external')}
        </Button>
        <p className="mt-1 text-center text-[12px] text-slate">{t('passkey.externalHint')}</p>
      </div>
    </div>
  );
}

function Backup() {
  const { closeConnect } = useWallet();
  const { busy, error, run } = usePasskeyAction();
  return (
    <div className="space-y-3">
      <p className="text-[14px] text-slate">{t('passkey.backupBody')}</p>
      {error && <ErrorText>{error}</ErrorText>}
      <Button className="w-full" disabled={busy} onClick={() => void run(addPasskey, closeConnect)}>
        {busy ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <Plus size={18} aria-hidden />}{' '}
        {t(busy ? 'passkey.adding' : 'passkey.add')}
      </Button>
      <Button className="w-full" variant="ghost" disabled={busy} onClick={closeConnect}>
        {t('passkey.skip')}
      </Button>
      <p className="text-center text-[12px] text-slate">{t('passkey.later')}</p>
    </div>
  );
}

export function usePasskeyAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (action: () => Promise<void>, done?: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      done?.();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run };
}
