import { createHmac, randomInt } from 'node:crypto';
import { Account, BASE_FEE, Keypair, Operation, TransactionBuilder, type Transaction } from '@stellar/stellar-sdk';

// Channel accounts: the source of every transaction the relayer builds itself
// (new passkey wallets, and calls signed by a passkey). They only lend a sequence
// number. Each holds 0 XLM and signs nothing else, so a call that tried to borrow
// its source account's signature would get nothing. Several of them let people
// sign up in the same second.
//
// Their keys are derived from the relayer secret, so there is no second secret to
// store, and replacing that secret replaces them. scripts/setup-relay-channels.ts
// creates them.

export const CHANNEL_COUNT = 5;

export function channelKeypairs(sponsor: Keypair, count = CHANNEL_COUNT): Keypair[] {
  return Array.from({ length: count }, (_, i) =>
    Keypair.fromRawEd25519Seed(createHmac('sha256', sponsor.rawSecretKey()).update(`pacta-relay-channel:${i}`).digest()),
  );
}

export function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Another transaction used this channel's sequence number first. Nothing was
// included or charged, so the same call can go out again from another channel.
export function channelBusy(error: string | undefined): boolean {
  return error === 'try_again_later' || (!!error && /(^|:)txBadSeq$/.test(error));
}

// Creates the missing channel accounts with 0 XLM, their reserves paid by the
// sponsor. Setup script only.
export function buildChannelSetup(sponsorAccount: Account, sponsor: Keypair, missing: Keypair[], passphrase: string): Transaction {
  const b = new TransactionBuilder(sponsorAccount, { fee: BASE_FEE, networkPassphrase: passphrase });
  for (const c of missing) {
    const id = c.publicKey();
    b.addOperation(Operation.beginSponsoringFutureReserves({ sponsoredId: id }))
      .addOperation(Operation.createAccount({ destination: id, startingBalance: '0' }))
      .addOperation(Operation.endSponsoringFutureReserves({ source: id }));
  }
  const tx = b.setTimeout(120).build();
  tx.sign(sponsor, ...missing);
  return tx;
}
