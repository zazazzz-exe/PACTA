import { useEffect, useState, type ReactNode } from 'react';
import { ChevronLeft, Clock, Loader2, RotateCcw, ShieldX } from 'lucide-react';
import { useWallet } from '../hooks/useWallet';
import { usePactLive } from '../hooks/usePactLive';
import {
  Status,
  postBond,
  depositCapital,
  releaseMilestone,
  emergencyRefund,
  cancel,
  reclaimBond,
  type WriteResult,
} from '../lib/contract';
import {
  formatFull,
  shortAddr,
  shortHash,
  fromTimestamp,
  countdown,
} from '../lib/format';
import { friendlyError } from '../lib/errors';
import { navigate } from '../lib/router';
import { contractExplorerUrl, txExplorerUrl } from '../lib/config';
import { useActiveNetwork } from '../lib/activeNetwork';
import { activeContractId } from '../lib/escrowConfig';
import { StatusPill } from '../components/StatusPill';
import { MilestoneTimeline } from '../components/MilestoneTimeline';
import { needsAttentionReason, pendingNextStep, deadlineLabel } from '../lib/agreementView';
import { ReputationBadge } from '../components/ReputationBadge';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { ProofPanel } from '../components/ProofPanel';
import { CopyButton } from '../components/CopyButton';
import { AmountDisplay } from '../components/AmountDisplay';
import { formatToken } from '../lib/pactMoney';
import { tokenCodeForSac } from '../lib/pactSummary';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Reveal } from '../components/Reveal';

interface Pending {
  key: string;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  variant: 'pact' | 'danger';
  fn: () => Promise<WriteResult<unknown>>;
}

export function AgreementDetail({ id }: { id: bigint }) {
  const { address, kycStatus } = useWallet();
  const net = useActiveNetwork();
  // Live-polls this Pact every 6s (paused while the tab is hidden, testnet-gated)
  // and pushes toast alerts on bond/deposit/milestone/complete/refund changes.
  const { agreement: a, loading, error, refetch: refresh } = usePactLive(id);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  async function run(label: string, fn: () => Promise<WriteResult<unknown>>) {
    setBusy(label);
    setActionErr(null);
    setTxHash(null);
    try {
      const { hash } = await fn();
      setTxHash(hash ?? null);
      await refresh();
      setTimeout(refresh, 4500); // RPC can lag a few seconds
    } catch (e) {
      setActionErr(friendlyError(e));
    } finally {
      setBusy(null);
    }
  }

  // Open the plain-language confirm step; the signature only happens on confirm.
  function ask(p: Pending) {
    setPending(p);
  }

  // Additive money actions (post bond, deposit, release) are gated on KYC
  // verification (Option B). Fund-returning actions (complete, emergency refund,
  // cancel) are never gated, so a user can always reclaim their own funds.
  function gated(p: Pending) {
    if (kycStatus === 'verified') ask(p);
    else navigate('/verify');
  }
  async function onConfirm() {
    if (!pending) return;
    await run(pending.key, pending.fn);
    setPending(null);
  }

  const agrId = `Pact ${id.toString().padStart(3, '0')}`;

  if (loading && !a) {
    return (
      <div className="mx-auto max-w-app flex items-center justify-center py-20 text-slate">
        <Loader2 className="animate-spin" size={20} aria-hidden />
      </div>
    );
  }
  if (error || !a) {
    return (
      <div className="mx-auto max-w-app">
        <div className="bg-paper border border-hairline rounded-card shadow-card p-6 text-center">
          <p className="text-refund text-[14px]">{error ?? 'Pact not found.'}</p>
          <Button variant="secondary" className="mt-4" onClick={() => navigate('/dashboard')}>
            Back to Pacts
          </Button>
        </div>
      </div>
    );
  }

  const isInvestor = address === a.investor;
  const isTrader = address === a.trader;
  const allReleased = a.released_milestones >= a.milestones;
  const code = tokenCodeForSac(a.token);
  const deadlinePassed = now >= Number(a.deadline);
  const unreleased = a.capital - a.released_amount;
  const isFinalRelease = a.released_milestones + 1 >= a.milestones;
  const nextTranche = isFinalRelease ? unreleased : a.capital / BigInt(a.milestones);
  const traderShort = shortAddr(a.trader, 4, 4);
  const signNote = (
    <span className="block mt-2 text-[12px] text-fog">
      You will sign a transaction on {net.label}.
    </span>
  );

  const headline = (() => {
    switch (a.status) {
      case Status.Active:
        return { amount: unreleased, label: 'Protected', bond: a.bond, proof: unreleased + a.bond };
      case Status.Pending:
        return { amount: a.capital, label: 'To be protected once funded', bond: a.bond, proof: (a.capital_deposited ? a.capital : 0n) + (a.bond_posted ? a.bond : 0n) };
      case Status.Completed:
        return { amount: a.capital, label: 'Released to the recipient', bond: undefined, proof: a.capital };
      case Status.Refunded:
        return { amount: unreleased + a.bond, label: 'Refunded to you', bond: undefined, proof: unreleased + a.bond };
      default:
        return { amount: a.capital, label: 'Pact cancelled', bond: undefined, proof: 0n };
    }
  })();

  const counterparty = isTrader ? a.investor : a.trader;
  const counterRole = isTrader ? 'Sender' : 'Recipient';
  const closed =
    a.status === Status.Completed || a.status === Status.Refunded || a.status === Status.Cancelled;

  const nextAction =
    needsAttentionReason(a, address, now) ??
    (a.status === Status.Pending
      ? pendingNextStep(a, address)
      : a.status === Status.Active
        ? isInvestor
          ? `Release a milestone when the work lands. ${deadlineLabel(a, now)}.`
          : `Waiting for the sender to release the next milestone. ${deadlineLabel(a, now)}.`
        : a.status === Status.Completed
          ? 'Completed. Every milestone was released and the bond returned.'
          : a.status === Status.Refunded
            ? 'Refunded. Unreleased funds and the bond went to the sender.'
            : 'Cancelled. Deposits and bonds went back to their owners.');

  const hasAction =
    (isTrader && a.status === Status.Pending && !a.bond_posted) ||
    (isTrader && a.status === Status.Pending && a.bond_posted) ||
    (isInvestor && a.status === Status.Pending) ||
    (isInvestor && a.status === Status.Active);

  return (
    <div className="mx-auto max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate('/dashboard')}
          aria-label="Back to Pacts"
          className="grid h-11 w-11 place-items-center rounded-control text-slate hover:bg-mist focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          <ChevronLeft size={20} aria-hidden />
        </button>
        <h1 className="flex-1 text-[20px] font-bold tracking-tight text-ink">Pact #{id.toString()}</h1>
        <StatusPill status={a.status} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        {/* Main column */}
        <div className="space-y-5">
          <Reveal>
            <div className="rounded-card border border-card bg-paper p-5 shadow-card">
              <AmountDisplay amount={headline.amount} code={code} label={headline.label} bond={headline.bond} />
            </div>
          </Reveal>

          <Reveal delay={60}>
            <button
              onClick={() => navigate(`/trader/${a.trader}`)}
              className="wallet-lift w-full rounded-card border border-card bg-paper p-5 text-left shadow-card focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <div className="flex items-center gap-3">
                <Avatar addr={counterparty} />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-fog">{counterRole}</p>
                  <p className="mono text-sm text-ink truncate">{shortAddr(counterparty, 6, 6)}</p>
                </div>
                <ReputationBadge trader={a.trader} publicKey={address ?? undefined} />
              </div>
            </button>
          </Reveal>

          <Reveal delay={120}>
            <div className="rounded-card border border-card bg-paper p-5 shadow-card">
              <MilestoneTimeline a={a} />
            </div>
          </Reveal>

          {a.status === Status.Active && (
            <Reveal delay={180}>
              <div
                className={`rounded-control p-4 flex items-center gap-2.5 text-[13px] ${
                  deadlinePassed ? 'bg-refund-tint text-refund-deep' : 'bg-deadline-tint text-deadline-deep'
                }`}
              >
                <Clock size={16} aria-hidden />
                {deadlinePassed ? (
                  <span>Refund available. The deadline has passed.</span>
                ) : (
                  <span>
                    Deadline in <span className="mono">{countdown(Number(a.deadline), now)}</span>
                    <span className="text-deadline/70"> · {fromTimestamp(a.deadline).toLocaleString()}</span>
                  </span>
                )}
              </div>
            </Reveal>
          )}
        </div>

        {/* Aside: actions + proof */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          <Reveal delay={60}>
          <div className="space-y-4">
          {txHash && (
            <div className="rounded-control bg-pact-soft text-pact p-3 text-[13px] flex items-center gap-2">
              <span>Done.</span>
              <a
                className="mono underline hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                href={txExplorerUrl(txHash)}
                target="_blank"
                rel="noreferrer"
              >
                tx {shortHash(txHash)}
              </a>
              <CopyButton value={txHash} label="Copy transaction hash" className="ml-auto -my-1" />
            </div>
          )}
          {actionErr && <p className="text-refund text-[13px]">{actionErr}</p>}

          <div className="rounded-card border border-card bg-mist p-4">
            <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-slate">Next step</p>
            <p className="mt-1 text-[15px] font-semibold text-ink">{nextAction}</p>
          </div>

          {hasAction && (
            <div className="space-y-3">
              {/* Trader + Pending + not bonded -> Post bond */}
              {isTrader && a.status === Status.Pending && !a.bond_posted && (
                <Button
                  variant="pact"
                  className="w-full"
                  disabled={!!busy}
                  onClick={() =>
                    gated({
                      key: 'bond',
                      title: 'Post security bond',
                      description: (
                        <>
                          Post a bond of <span className="mono text-ink">{formatToken(a.bond, code)}</span>. It
                          is held by the contract as protection and returned to you when the Pact
                          completes.
                          {signNote}
                        </>
                      ),
                      confirmLabel: 'Post bond',
                      variant: 'pact',
                      fn: () => postBond(address!, a.id),
                    })
                  }
                >
                  Post bond ({formatToken(a.bond, code)})
                </Button>
              )}

              {/* Investor + Pending + not deposited -> Deposit capital */}
              {isInvestor && a.status === Status.Pending && !a.capital_deposited && (
                <Button
                  variant="pact"
                  className="w-full"
                  disabled={!!busy}
                  onClick={() =>
                    gated({
                      key: 'deposit',
                      title: 'Deposit funds',
                      description: (
                        <>
                          Deposit <span className="mono text-ink">{formatToken(a.capital, code)}</span> into the
                          Pact. It is released to the recipient milestone by milestone.
                          {signNote}
                        </>
                      ),
                      confirmLabel: 'Deposit',
                      variant: 'pact',
                      fn: () => depositCapital(address!, a.id),
                    })
                  }
                >
                  Deposit funds ({formatToken(a.capital, code)})
                </Button>
              )}

              {/* Investor + Active + milestones remaining -> Release */}
              {isInvestor && a.status === Status.Active && !allReleased && (
                <Button
                  variant="pact"
                  className="w-full"
                  disabled={!!busy}
                  onClick={() =>
                    gated({
                      key: 'release',
                      title: isFinalRelease ? 'Release final milestone' : 'Release next milestone',
                      description: (
                        <>
                          Release the next milestone to the recipient. About{' '}
                          <span className="mono text-ink">{formatToken(nextTranche, code)}</span> goes to{' '}
                          <span className="mono text-ink">{traderShort}</span>.
                          {isFinalRelease && (
                            <span className="block mt-2">
                              This is the final milestone, so it also returns the{' '}
                              <span className="mono text-ink">{formatToken(a.bond, code)}</span> bond to the
                              recipient and completes the Pact.
                            </span>
                          )}
                          {signNote}
                        </>
                      ),
                      confirmLabel: isFinalRelease ? 'Release and complete' : 'Release',
                      variant: 'pact',
                      fn: () => releaseMilestone(address!, a.id),
                    })
                  }
                >
                  {isFinalRelease ? 'Release final milestone' : 'Release next milestone'}
                </Button>
              )}

              {/* Trader + Pending + bonded -> Reclaim bond (sender never funded) */}
              {isTrader && a.status === Status.Pending && a.bond_posted && (
                <Button
                  variant="danger"
                  className="w-full"
                  disabled={!!busy}
                  onClick={() =>
                    ask({
                      key: 'reclaim',
                      title: 'Reclaim bond',
                      description: (
                        <>
                          Reclaim your <span className="mono text-ink">{formatToken(a.bond, code)}</span> bond.
                          The sender has not funded this Pact, so reclaiming it cancels the Pact and
                          returns any deposited funds to the sender.{signNote}
                        </>
                      ),
                      confirmLabel: 'Reclaim bond',
                      variant: 'danger',
                      fn: () => reclaimBond(address!, a.id),
                    })
                  }
                >
                  <RotateCcw size={18} aria-hidden /> Reclaim bond
                </Button>
              )}

              {/* Investor + Active -> Emergency refund (locked until deadline) */}
              {isInvestor && a.status === Status.Active && (
                <div>
                  <Button
                    variant="danger"
                    className="w-full"
                    disabled={!!busy || !deadlinePassed}
                    onClick={() =>
                      ask({
                        key: 'refund',
                        title: 'Emergency refund',
                        description: (
                          <>
                            Reclaim <span className="mono text-ink">{formatToken(unreleased, code)}</span> of
                            unreleased capital plus the <span className="mono text-ink">{formatToken(a.bond, code)}</span>{' '}
                            bond, totalling <span className="mono text-ink">{formatToken(unreleased + a.bond, code)}</span>,
                            back to you. The recipient forfeits the bond.{signNote}
                          </>
                        ),
                        confirmLabel: 'Refund to me',
                        variant: 'danger',
                        fn: () => emergencyRefund(address!, a.id),
                      })
                    }
                  >
                    <RotateCcw size={18} aria-hidden /> Emergency refund
                  </Button>
                  {!deadlinePassed && (
                    <p className="mt-1.5 text-[13px] text-slate text-center">
                      Refund unlocks when the deadline passes.
                    </p>
                  )}
                </div>
              )}

              {/* Investor + Pending -> Cancel */}
              {isInvestor && a.status === Status.Pending && (
                <Button
                  variant="danger"
                  className="w-full"
                  disabled={!!busy}
                  onClick={() =>
                    ask({
                      key: 'cancel',
                      title: 'Cancel Pact',
                      description: (
                        <>
                          Cancel this Pact. Any deposited funds and posted bond are returned to their
                          owners.{signNote}
                        </>
                      ),
                      confirmLabel: 'Cancel Pact',
                      variant: 'danger',
                      fn: () => cancel(address!, a.id),
                    })
                  }
                >
                  <ShieldX size={18} aria-hidden /> Cancel Pact
                </Button>
              )}
            </div>
          )}

          {closed && (
            <p className="text-[13px] text-slate">This Pact is closed. No further actions.</p>
          )}
          {!isInvestor && !isTrader && !closed && (
            <p className="text-[13px] text-slate">
              You are viewing this Pact. Only the sender and recipient can act on it.
            </p>
          )}

          <ProofPanel
            id={agrId}
            code={code}
            protectedAmount={formatFull(headline.proof)}
            txHash={txHash ? shortHash(txHash) : undefined}
            contractShort={shortAddr(activeContractId(), 6, 6)}
            explorerUrl={contractExplorerUrl()}
          />
          </div>
          </Reveal>
        </aside>
      </div>

      <ConfirmDialog
        open={!!pending}
        title={pending?.title ?? ''}
        description={pending?.description}
        confirmLabel={pending?.confirmLabel ?? 'Confirm'}
        variant={pending?.variant ?? 'pact'}
        busy={!!busy}
        onConfirm={onConfirm}
        onCancel={() => !busy && setPending(null)}
      />
    </div>
  );
}
