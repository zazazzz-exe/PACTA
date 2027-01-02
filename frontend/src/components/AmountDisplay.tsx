import { Lock } from 'lucide-react';
import { formatToken, phpEstimate } from '../lib/pactMoney';

// The one big protected/capital figure per screen (DESIGN §6.4). Always pairs
// the token amount with a local-currency anchor for non-crypto users.
export function AmountDisplay({
  label = 'Protected in escrow',
  amount,
  code,
  bond,
}: {
  label?: string;
  amount: bigint;
  code: string;
  bond?: bigint;
}) {
  return (
    <div>
      <p className="text-[13px] text-slate mb-1.5">{label}</p>
      <div className="flex items-baseline gap-2 flex-wrap">
        <span className="mono text-[30px] font-semibold text-ink leading-none">
          {formatToken(amount, code)}
        </span>
        <span className="text-sm text-fog">{phpEstimate([{ code, amount }])}</span>
      </div>
      {bond != null && bond > 0n && (
        <p className="flex items-center gap-1.5 mt-2 text-[13px] text-pact">
          <Lock size={16} aria-hidden /> {formatToken(bond, code)} bond held as protection
        </p>
      )}
    </div>
  );
}
