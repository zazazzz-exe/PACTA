# KYC diagnosis, 2026-12-24

**Problem:** test users on getpacta.app could not get verified, so they could not create a Pact.

**Cause:** the Didit account had no credits, so Didit refused to create verification sessions.

## Evidence
- Live app, fresh throwaway wallet: `kyc-request-nonce` 200, `kyc-verify-wallet` 200, `kyc-status` 200 (hosted provider), `kyc-start-verification` **500**.
- The same session request sent directly to Didit: **400**, "You don't have enough credits to perform this request."
- Didit's session list held two sessions, both from July and both expired.
- Not checked: the Vercel logs (no login on the machine used), and whether production holds the same Didit keys as the local `.env`.

## Suspected causes
| Cause | Finding |
|---|---|
| Sandbox keys in production | Not the cause. A Didit sandbox approval would have counted as real; now refused. |
| Webhook address or secret | Address reachable, secret matches the local `.env`. `getpacta.app` redirects to `www`, which Didit does not follow. |
| Slower than Didit's 5 seconds | Likely. A similar endpoint took 5.2 to 5.6 seconds, about 0.8 seconds per database call. |
| Wrong workflow id | No. It exists and is published. |
| Wrong return URL | Likely. The July session returned to the old `pacta-zarrah.vercel.app` address, where the session cookie does not exist. |

## Bugs that would have kept users stuck
- "Check status" read only our database, never Didit.
- A failed start showed no message.
- After returning from Didit the page asked for a wallet instead of showing the result, and connecting left the page.
- An unfinished verification could not be restarted.
- Reusing an ID on a second wallet failed silently.
- A wallet whose data was erased could not open the verify prompt.
