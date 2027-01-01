import { useEffect, useState } from 'react';
import { lookupPhone, looksLikePhone, phoneMessage, PhoneError, type Contact } from '../lib/phoneClient';

export type PhoneLookup =
  | { state: 'none' } // not a phone number
  | { state: 'looking' }
  | { state: 'found'; contact: Contact }
  | { state: 'missing' }
  | { state: 'confirm' } // needs a session first (components/ConfirmWallet)
  | { state: 'error'; message: string };

// Resolve a phone number typed into the recipient field (debounced, so a
// lookup runs once the user stops typing; lookups are rate limited).
// Change `session` after the wallet is confirmed to run the lookup again.
export function usePhoneRecipient(input: string, session: unknown): PhoneLookup {
  const [result, setResult] = useState<PhoneLookup>({ state: 'none' });
  useEffect(() => {
    if (!looksLikePhone(input)) {
      setResult({ state: 'none' });
      return;
    }
    let live = true;
    setResult({ state: 'looking' });
    const id = window.setTimeout(() => {
      lookupPhone(input.trim())
        .then((r) => live && setResult(r.found ? { state: 'found', contact: r } : { state: 'missing' }))
        .catch((e) => {
          if (!live) return;
          const code = e instanceof PhoneError ? e.code : '';
          setResult(code === 'session' ? { state: 'confirm' } : { state: 'error', message: phoneMessage(code) });
        });
    }, 500);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [input, session]);
  return result;
}
