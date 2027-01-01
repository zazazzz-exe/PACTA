import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { useWallet } from '../hooks/useWallet';
import { navigate, isVerificationReturn } from '../lib/router';
import { friendlyError } from '../lib/errors';
import {
  startVerification,
  submitMedia,
  eraseKyc,
  fetchKycStatus,
  refreshFromProvider,
  type ProviderMode,
} from '../lib/kycClient';
import { pollResult, type KycResult } from '../lib/kycPoll';
import { pendingMessage, rejectedMessage } from '../lib/kycCopy';
import { Button } from '../components/Button';
import { ConfirmWallet } from '../components/ConfirmWallet';
import { IdentityBadge } from '../components/kyc/IdentityBadge';
import { ConsentStep } from '../components/kyc/ConsentStep';
import { DocumentCapture } from '../components/kyc/DocumentCapture';
import { LivenessCapture } from '../components/kyc/LivenessCapture';

const RETURN_KEY = 'pacta.kyc.return';

type Step = 'consent' | 'document' | 'liveness' | 'submitting';

const DOC_TYPES = [
  { id: 'national_id', label: 'National ID' },
  { id: 'passport', label: 'Passport' },
  { id: 'drivers_license', label: "Driver's license" },
];

export function Verify() {
  const { address, connect, kycStatus, kycLoading, refreshKyc } = useWallet();
  const [step, setStep] = useState<Step>('consent');
  const [docType, setDocType] = useState('national_id');
  const [country, setCountry] = useState('PH');
  const [file, setFile] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<Blob | null>(null);
  const [providerMode, setProviderMode] = useState<ProviderMode | null>(null);
  const [err, setErr] = useState<string | null>(null);
  // Did we just come back from the hosted provider (Didit)?
  const [returning] = useState(() => !!sessionStorage.getItem(RETURN_KEY) || isVerificationReturn());
  const [checking, setChecking] = useState(returning);
  const [result, setResult] = useState<KycResult | null>(null);
  const [restarting, setRestarting] = useState(false);
  const run = useRef(0); // the current check; a newer one (or leaving) cancels it
  const autoChecked = useRef<string | null>(null);

  // Ask the provider for the result, not only our own database, so a lost webhook
  // cannot leave the user stuck. Works from the session cookie alone: after the
  // round trip to Didit the wallet is not connected yet.
  async function check() {
    const id = ++run.current;
    setChecking(true);
    setRestarting(false);
    setErr(null);
    try {
      const r = await pollResult(refreshFromProvider, { cancelled: () => run.current !== id });
      if (run.current !== id) return;
      setResult(r);
      await refreshKyc();
    } catch (e) {
      if (run.current === id) setErr(friendlyError(e));
    } finally {
      if (run.current === id) {
        setChecking(false);
        setStep('consent');
      }
    }
  }

  useEffect(() => {
    if (returning) {
      sessionStorage.removeItem(RETURN_KEY);
      // Drop Didit's query so a reload or a disconnect does not count as a return.
      window.history.replaceState(null, '', `${window.location.pathname}#/verify`);
      void check();
    }
    // The browser's Back button can restore this page as it was while redirecting.
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) void check();
    };
    window.addEventListener('pageshow', onShow);
    return () => {
      window.removeEventListener('pageshow', onShow);
      run.current++;
      autoChecked.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Once a wallet is connected: look for its result once if it is waiting for one,
  // otherwise read the provider mode and why the last attempt failed.
  useEffect(() => {
    if (!address || kycLoading || checking) return;
    if (kycStatus === 'pending') {
      if (autoChecked.current === address) return;
      autoChecked.current = address;
      void check();
      return;
    }
    let alive = true;
    fetchKycStatus()
      .then((s) => {
        if (!alive) return;
        setProviderMode(s.providerMode);
        setResult({ kycStatus: s.kycStatus, reason: s.reason ?? null });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address, kycStatus, kycLoading]);

  // Consent accepted: hosted providers redirect out; capture providers continue
  // to the in-app document/liveness steps.
  async function onConsent() {
    setErr(null);
    setStep('submitting');
    try {
      const mode = providerMode ?? (await fetchKycStatus()).providerMode;
      setProviderMode(mode);
      if (mode === 'capture') {
        setStep('document');
        return;
      }
      const res = await startVerification({});
      if (!res.url) throw new Error('/api/kyc-start-verification 503');
      sessionStorage.setItem(RETURN_KEY, '1');
      window.location.href = res.url;
    } catch (e) {
      setErr(friendlyError(e));
      setStep('consent');
    }
  }

  async function submit() {
    setErr(null);
    setStep('submitting');
    try {
      const { providerRef } = await startVerification({ docType, country });
      const fd = new FormData();
      if (file) fd.append('document', file, file.name);
      if (selfie) fd.append('selfie', selfie, 'selfie.jpg');
      const { status } = await submitMedia(providerRef, fd);
      setResult({ kycStatus: status, reason: null });
      setRestarting(false);
      await refreshKyc();
      setStep('consent');
    } catch (e) {
      setErr(friendlyError(e));
      setStep('document');
    }
  }

  function restart() {
    setRestarting(true);
    setErr(null);
    setFile(null);
    setSelfie(null);
    setStep('consent');
  }

  // Without a connected wallet, only a result fetched just now can be shown.
  const status = address ? kycStatus : result?.kycStatus;
  const reason = result && result.kycStatus === status ? result.reason : null;

  return (
    <div className="mx-auto max-w-app">
      <div className="mb-4 flex items-center gap-2">
        <button
          onClick={() => navigate('/dashboard')}
          aria-label="Back to dashboard"
          className="grid h-11 w-11 place-items-center rounded-control text-slate hover:bg-mist focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          <ChevronLeft size={20} aria-hidden />
        </button>
        <h1 className="text-[22px] font-medium tracking-tight text-ink">Verify your identity</h1>
      </div>

      <div className="rounded-card border border-hairline bg-paper p-6 shadow-card">
        {err && (
          <p role="alert" className="mb-4 rounded-control bg-refund-tint p-3 text-[13px] text-refund">
            {err}
          </p>
        )}
        {checking ? (
          <Centered>
            <div role="status" className="text-center text-slate">
              <Loader2 className="mx-auto animate-spin" size={20} aria-hidden />
              <p className="mt-3 text-[14px]">Checking your result. This can take up to half a minute.</p>
            </div>
          </Centered>
        ) : address && kycLoading ? (
          <Centered>
            <Loader2 className="animate-spin" size={20} aria-hidden />
          </Centered>
        ) : status === 'verified' ? (
          <Verified onConnect={address ? undefined : connect} />
        ) : status === 'pending' && !restarting ? (
          <Pending reason={reason} onCheck={() => void check()} onRestart={address ? restart : undefined} />
        ) : status === 'rejected' && !restarting ? (
          <Rejected reason={reason} onRetry={address ? restart : connect} connected={!!address} />
        ) : !address ? (
          <Disconnected onConnect={connect} text="Connect your wallet to verify your identity." />
        ) : status === 'unknown' ? (
          <Disconnected text="Confirm this wallet is yours to start. It moves no funds." />
        ) : step === 'consent' ? (
          <ConsentStep onAccept={onConsent} />
        ) : step === 'document' ? (
          <DocumentStep
            docType={docType}
            setDocType={setDocType}
            country={country}
            setCountry={setCountry}
            file={file}
            setFile={setFile}
            onContinue={() => setStep('liveness')}
          />
        ) : step === 'liveness' ? (
          <LivenessStep
            selfie={selfie}
            setSelfie={setSelfie}
            onBack={() => setStep('document')}
            onSubmit={submit}
          />
        ) : (
          <Centered>
            <div role="status" className="flex items-center gap-2 text-slate">
              <Loader2 className="animate-spin" size={20} aria-hidden /> Starting your verification
            </div>
          </Centered>
        )}
      </div>

      {address && ['verified', 'pending', 'rejected', 'expired'].includes(kycStatus) && (
        <div className="mt-4 text-center">
          <EraseData onDone={refreshKyc} />
        </div>
      )}

      <p className="mt-4 text-center text-[12px] text-fog">
        Your documents go straight to the verification provider and are never stored by PACTA. This
        protects the app; the on-chain contract is unchanged.
      </p>
    </div>
  );
}

function EraseData({ onDone }: { onDone: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function erase() {
    setBusy(true);
    try {
      await eraseKyc();
      await onDone();
    } catch {
      /* ignore — the status refresh reflects reality */
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  if (!confirming) {
    return (
      <button
        onClick={() => setConfirming(true)}
        className="text-[13px] text-refund hover:underline focus:outline-none focus-visible:underline"
      >
        Erase my identity data
      </button>
    );
  }
  return (
    <div className="inline-flex flex-wrap items-center justify-center gap-3 text-[13px]">
      <span className="text-slate">Erase your verification data?</span>
      <button
        disabled={busy}
        onClick={erase}
        className="font-medium text-refund hover:underline disabled:opacity-50 focus:outline-none focus-visible:underline"
      >
        {busy ? 'Erasing' : 'Yes, erase'}
      </button>
      <button
        disabled={busy}
        onClick={() => setConfirming(false)}
        className="text-slate hover:underline focus:outline-none focus-visible:underline"
      >
        Cancel
      </button>
    </div>
  );
}

function DocumentStep({
  docType,
  setDocType,
  country,
  setCountry,
  file,
  setFile,
  onContinue,
}: {
  docType: string;
  setDocType: (v: string) => void;
  country: string;
  setCountry: (v: string) => void;
  file: File | null;
  setFile: (f: File | null) => void;
  onContinue: () => void;
}) {
  return (
    <div className="space-y-4">
      <h2 className="text-[16px] font-medium text-ink">Your ID document</h2>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1.5 block text-[13px] text-slate">Document type</span>
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
            className="h-12 w-full rounded-control border border-hairline bg-paper px-3 text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
          >
            {DOC_TYPES.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[13px] text-slate">Issuing country</span>
          <input
            value={country}
            onChange={(e) => setCountry(e.target.value.toUpperCase().slice(0, 3))}
            placeholder="PH"
            className="mono h-12 w-full rounded-control border border-hairline bg-paper px-3.5 text-ink placeholder:text-fog focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
          />
        </label>
      </div>

      <DocumentCapture file={file} onFile={setFile} />

      <Button className="w-full" disabled={!file} onClick={onContinue}>
        Continue
      </Button>
    </div>
  );
}

function LivenessStep({
  selfie,
  setSelfie,
  onBack,
  onSubmit,
}: {
  selfie: Blob | null;
  setSelfie: (b: Blob | null) => void;
  onBack: () => void;
  onSubmit: () => void;
}) {
  return (
    <div className="space-y-4">
      <h2 className="text-[16px] font-medium text-ink">Liveness check</h2>
      <p className="text-[13px] text-slate">Take a quick selfie so we can match it to your ID.</p>

      <LivenessCapture blob={selfie} onBlob={setSelfie} />

      <div className="flex gap-3">
        <Button variant="secondary" onClick={onBack}>
          Back
        </Button>
        <Button className="flex-1" disabled={!selfie} onClick={onSubmit}>
          Submit for verification
        </Button>
      </div>
    </div>
  );
}

function Rejected({
  reason,
  onRetry,
  connected,
}: {
  reason: string | null;
  onRetry: () => void;
  connected: boolean;
}) {
  const m = rejectedMessage(reason);
  return (
    <div className="text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-refund-tint text-refund">
        <AlertTriangle size={24} aria-hidden />
      </span>
      <h2 className="mt-4 text-[16px] font-medium text-ink">{m.title}</h2>
      <p className="mx-auto mt-1 max-w-xs text-[14px] text-slate">{m.body}</p>
      <Button className="mt-5" onClick={onRetry}>
        {connected ? 'Try again' : 'Connect wallet'}
      </Button>
    </div>
  );
}

function Verified({ onConnect }: { onConnect?: () => void }) {
  return (
    <div className="text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-accent-tint text-accent">
        <CheckCircle2 size={26} aria-hidden />
      </span>
      <h2 className="mt-4 flex items-center justify-center gap-2 text-[16px] font-medium text-ink">
        You're verified <IdentityBadge status="verified" />
      </h2>
      <p className="mx-auto mt-1 max-w-xs text-[14px] text-slate">
        {onConnect
          ? 'Connect your wallet again to create your first Pact.'
          : 'Your wallet is verified. You can now create and fund Pacts.'}
      </p>
      <Button className="mt-5" onClick={onConnect ?? (() => navigate('/dashboard'))}>
        {onConnect ? 'Connect wallet' : 'Back to dashboard'}
      </Button>
    </div>
  );
}

function Pending({
  reason,
  onCheck,
  onRestart,
}: {
  reason: string | null;
  onCheck: () => void;
  onRestart?: () => void;
}) {
  const m = pendingMessage(reason);
  return (
    <div className="text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-deadline-tint text-deadline-deep">
        <Clock size={24} aria-hidden />
      </span>
      <h2 className="mt-4 text-[16px] font-medium text-ink">{m.title}</h2>
      <p className="mx-auto mt-1 max-w-xs text-[14px] text-slate">{m.body}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <Button onClick={onCheck}>Check again</Button>
        {/* Only when nothing is being reviewed: starting again replaces the session. */}
        {onRestart && reason === 'not_finished' && (
          <Button variant="secondary" onClick={onRestart}>
            Start again
          </Button>
        )}
      </div>
    </div>
  );
}

// Without onConnect the wallet is open but has not been confirmed yet.
function Disconnected({ onConnect, text }: { onConnect?: () => void; text: string }) {
  return (
    <div className="text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-accent-tint text-accent">
        <ShieldCheck size={24} aria-hidden />
      </span>
      <p className="mx-auto mt-4 max-w-xs text-[14px] text-slate">{text}</p>
      <div className="mt-4">{onConnect ? <Button onClick={onConnect}>Connect wallet</Button> : <ConfirmWallet />}</div>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center justify-center py-10 text-slate">{children}</div>;
}
