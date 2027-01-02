# Passkey wallet in the app: implementation plan (Week 2, D1 app side and D2)

**Goal:** a new user creates a wallet with a passkey, holds 0 XLM, and can send, verify,
pay by phone and finish a full Pact.

**Architecture:** the browser signs Soroban authorization entries with the passkey. The fee
relayer builds the transaction around them on one of its channel accounts, fee-bumps it
with the sponsor and submits it. External wallets keep their current path. Screens still
talk only to `ChainAdapter` and `lib/contract.ts`.

**Spec:** `SPRINT.md`, prompt S2. Contract: `docs/passkey-wallet.md`.

## Constraints
- Testnet only. `contracts/` is not touched. One commit per checklist item, on `sprint/week-2`.
- Browser storage holds only the credential id, public key and wallet address.
- No existing security check is weakened. Copy rules: no em-dashes, PHP is an estimate.
- Creating the channel accounts on testnet needs the owner's yes first.

## Decisions
| Topic | Decision |
|---|---|
| Passkey site (rpId) | `getpacta.app` for it and its subdomains, otherwise the page's own host |
| Finding a wallet on a new device | The first passkey's public key is recovered from two possible keys in a signature, and the one whose wallet exists on chain is used. Backup passkeys carry the wallet address in their user handle. Always confirmed with the wallet's `signers()`. |
| Transaction source | 5 channel accounts, derived from the relayer secret, holding 0 XLM (reserves sponsored). Chosen at random; another is tried on a sequence clash. This also fixes simultaneous sign-ups. |
| What the relayer signs for passkey wallets | One contract call with exactly one authorization entry, from a contract whose code is the PACTA wallet, for that same call: escrow writes, USDC or XLM `transfer`, or the wallet's own `add_signer` / `remove_signer` |
| Removing a passkey | Signed by a passkey that stays, which proves it works |
| Paying a C address | Token contract `transfer`, and only when the address is a PACTA wallet, so funds cannot be sent to a contract that cannot use them |
| KYC sign-in | Assertion over the full text challenge (it holds the one-time nonce and the address). It is never 32 bytes, so it can never approve a transaction. |
| Earlier KYC on an external wallet | Does not carry over: the person verifies again |
| Public SEP-2 listing | Not offered to passkey wallets: SEP-2 answers are G accounts |
| Convert | Not available to passkey wallets: classic path payments need a G account |

## Review focus
- Two sign-ups in the same second: both succeed.
- The user cancels the fingerprint prompt at any step: a clear message, and nothing is half done.
- Passkey made, but wallet creation fails: retrying finishes the same wallet and makes no second passkey.
- A removed passkey tries to sign in: refused.
- Sending to a contract address that is not a wallet: refused before signing.

## Tasks

### 1. Passkey sign-up and sign-in
- Create `frontend/src/lib/passkey/`: `webauthn.ts` (`createPasskey`, `signWithPasskey`, DER to
  low-s `r || s`), `address.ts` (`walletAddressFor`), `recover.ts` (`recoverPublicKeys`),
  `store.ts` (`savedWallet`, `saveWallet`), `wallet.ts` (`signUp`, `signIn`, `readSigners`,
  active wallet).
- Create `api/_lib/relay/channels.ts` (`channelKeypairs(secret, count)`), `scripts/setup-relay-channels.ts`.
  `create-wallet` uses channels and retries on `txBadSeq` or `try_again_later`.
- Connect sheet: Create wallet, Sign in, and "Connect a Stellar wallet".
- Tests: signature conversion against the contract's rules, address equals the relayer's, key recovery,
  sign-in with first, backup, removed and unknown passkeys, channel retry, both of two clashing sign-ups.

### 2. Backup passkey, add and remove
- Onboarding step after sign-up with Skip; Profile "Passkeys" card.
- `addPasskey()`, `removePasskey(credentialId)`.
- Tests: new passkey carries the wallet address; removal is signed by a passkey that stays; the last one has no remove button.

### 3. Signing Send and every Pact action
- `api/_lib/relay/policy.ts`: `checkPasskeyCall`; `api/relay.ts`: `action=submit-auth` with `{ func, auth }`.
- `frontend/src/lib/passkey/invoke.ts`: simulate, sign the entry, submit.
- `StellarAdapter` and `contract.ts` route C addresses through it; balances from the token contracts;
  activity from contract events (about 7 days).
- New Pacts from a passkey wallet default to USDC.
- Tests: every refused shape (two entries, source-account credentials, other contract code, entry for a
  different call, other functions), every escrow action accepted, retries re-use the same signature.

### 4. KYC sign-in
- `api/_lib/kyc/verifyPasskey.ts`; `kyc-request-nonce` and `kyc-verify-wallet` accept C addresses.
- Same nonce expiry, single use, rate limits and cookie. SEP-45 noted in `docs/kyc.md` as the later option.
- Tests: valid, wrong challenge, reused nonce, wrong origin, wrong rpId, no user verification, not a signer,
  not a PACTA wallet.

### 5. Pay by phone from a passkey wallet
- Register, look up and pay with a C address; public listing refused for C addresses, with the reason shown.
- Tests: each of those.

### 6. D2 evidence
- `docs/evidence/d2.md`: FEDERATION_SERVER line, a lookup of a verified test number, test output.
- Add missing phone tests: opt-out of the public directory.

### 7. Live check on testnet
- After the channel accounts exist: sign up, backup, remove, send, and a full Pact from a wallet with 0 XLM,
  using a virtual authenticator. Then the phone recording guide.
