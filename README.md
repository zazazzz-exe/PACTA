<p align="center">
  <img alt="PACTA logo" src="frontend/public/brand/pacta-logo.png" width="96" />
</p>

<h1 align="center">PACTA</h1>

<p align="center"><strong>Payments made simple. Protection made certain.</strong></p>

<p align="center">
  <a href="https://github.com/zazazzz-exe/PACTA/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/zazazzz-exe/PACTA/actions/workflows/ci.yml/badge.svg" /></a>
  <img alt="Network: Stellar testnet" src="https://img.shields.io/badge/network-Stellar%20testnet-4562F2" />
  <img alt="Contracts: Soroban" src="https://img.shields.io/badge/contracts-Soroban-FF5F1F" />
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-171B27" />
</p>

<p align="center">
  <a href="https://www.getpacta.app"><strong>Open the app</strong></a> ·
  <a href="https://drive.google.com/drive/folders/1BQ8HlM4eimoUGTmbB2HzL5LoTOqFO4pD?usp=sharing">Demo video</a> ·
  <a href="docs/CONTRACTS_AND_TRANSACTIONS.md">Contracts and transactions</a>
</p>

<p align="center">
  <img alt="PACTA landing page" src="assets/landing.png" width="900" />
</p>

PACTA is a stablecoin wallet on **Stellar**, made for Filipino users. You open it with your fingerprint, face or screen lock, pay by phone number, and see your balance in dollars or pesos. When a payment needs protecting, you send it as a **Pact**: a Soroban smart contract holds the money and releases it one milestone at a time.

PACTA is **non-custodial**. It never holds your keys or your money, and you approve every transaction yourself.

> **Status: Stellar testnet, test money only.** The contracts have not been independently audited, and an audit is required before mainnet. Please do not upload a real ID while PACTA is on testnet.

PACTA is part of the [Stellar Instawards](https://stellar.gitbook.io/scf-handbook/scf-awards/instawards).

## Contents

- [The problem](#the-problem)
- [What you can do](#what-you-can-do)
- [How a Pact works](#how-a-pact-works)
- [Contracts on testnet](#contracts-on-testnet)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Testing and deployment](#testing-and-deployment)
- [Roadmap](#roadmap)
- [Documentation](#documentation)
- [Team](#team)

## The problem

Digital wallets move money, but they do not protect it. Once you pay a stranger for a freelance project, a custom order or a marketplace purchase, you have to trust them to deliver. Platforms that do protect payments hold your money for you and keep your reputation on their site.

Crypto wallets add their own hurdles: a seed phrase to write down, and a second coin to buy just to pay fees.

PACTA puts both in one app: an easy wallet, and protection when a payment needs it.

## What you can do

| Sign in with a passkey | Your wallet | A Pact |
|---|---|---|
| <img alt="Create a wallet with a passkey" src="assets/sign-in.png" width="260" /> | <img alt="Wallet home with a USDC balance" src="assets/home.png" width="260" /> | <img alt="A completed Pact with its milestones" src="assets/pact.png" width="260" /> |

### Wallet
- **Passkey wallet.** Create a wallet with a fingerprint, face or screen lock. There is no seed phrase and no extension. The wallet is a smart contract that only your passkeys control, and you can add a backup passkey. [More](docs/passkey-wallet.md)
- **No XLM needed.** PACTA's relayer pays the network fees on testnet, within daily limits. [More](docs/fee-relayer.md)
- **Pay by phone number.** Link a Philippine mobile number with an SMS code, and other PACTA users can pay that number. Numbers are stored only as keyed hashes. [More](docs/pay-by-phone.md)
- **Send and receive** USDC, XLM and other Stellar assets, by address or phone number. Share your QR code to get paid.
- **Convert** between assets on Stellar's built-in exchange. This works with connected Stellar wallets, and not yet with passkey wallets.
- **Bring your own wallet.** Freighter, xBull and Hana can be connected instead.

### Protection
- **Pacts.** Payments held by a contract, released by milestone, backed by a bond from the recipient.
- **Risk Lens.** Before you send a Pact, PACTA reads the recipient's past Pacts from the blockchain and explains them in plain language. The numbers are worked out in code. The AI model (Google Gemini) only writes the explanation, and it never gives investment advice. [More](docs/product/FEATURE_RISK_LENS.md)
- **On-chain reputation.** Completed and refunded Pacts are recorded by the contract.
- **Identity check.** Creating a Pact, posting a bond, depositing and releasing require a verified wallet. Everyday wallet use does not, and getting your money back is never blocked. [More](docs/kyc.md)

Peso amounts are estimates from indicative rates, not quotes.

## How a Pact works

```mermaid
flowchart LR
  A[Sender sets the terms] --> B[Recipient posts a bond]
  B --> C[Sender deposits the payment]
  C --> D[Sender releases each milestone]
  D --> E[Completed: bond returns to the recipient]
  C --> F[Deadline passes: sender can claim a refund]
  D --> F
  F --> G[Refunded: unreleased money and the bond go to the sender]
```

Holding money in a contract is not enough by itself, because money that has been released cannot be taken back. Two things protect the sender:

1. **Milestones** limit how much is at risk at any time.
2. **The bond** is the recipient's own money. They lose it if the sender claims a refund after the deadline.

Either the sender's releases or the sender's refund decides the outcome. There is no dispute process yet: see [the options being considered](docs/DISPUTES.md).

## Contracts on testnet

| Contract | Address |
|---|---|
| Pact escrow | [`CDES4GTFPX3QLQYGNK3MEE2HKXSNS23KR5UDDURSBE4TJKAZYJP4BPI5`](https://stellar.expert/explorer/testnet/contract/CDES4GTFPX3QLQYGNK3MEE2HKXSNS23KR5UDDURSBE4TJKAZYJP4BPI5) |
| Passkey wallet factory | [`CA7T6IFUAUPDVPQUMEVQD2EYRIAV3UN3WNGI5PO7NPFQMALM4FFPESXA`](https://stellar.expert/explorer/testnet/contract/CA7T6IFUAUPDVPQUMEVQD2EYRIAV3UN3WNGI5PO7NPFQMALM4FFPESXA) |

A full Pact made with a passkey wallet that holds no XLM (1 USDC, two milestones):

| Step | Transaction |
|---|---|
| Create the wallet | [`49376099…7e31`](https://stellar.expert/explorer/testnet/tx/49376099ff6e7958ab39500243f328b332ddc643bc7f686af0e5386701837e31) |
| Create the Pact | [`8f23c684…b82d`](https://stellar.expert/explorer/testnet/tx/8f23c68432f57265801374b8ae358fdc70c0d90325132b23cba03fff5245b82d) |
| Recipient posts the bond | [`fee7abcd…dbd7`](https://stellar.expert/explorer/testnet/tx/fee7abcd2bc99dfe9c83bc8715a4101d3d205809e29738bde0b86f7fb5dadbd7) |
| Deposit the payment | [`30b6d8c3…e539`](https://stellar.expert/explorer/testnet/tx/30b6d8c361c99d8a5bac3723b73f29db84c33c838be7249f08139dc4535fe539) |
| Release milestone 1 | [`77475b57…e62a`](https://stellar.expert/explorer/testnet/tx/77475b57f4df2f72163e0bcab9906544e8fffc5ad6ead83f215e083d937ce62a) |
| Final release, bond returned | [`1b29b608…a01b`](https://stellar.expert/explorer/testnet/tx/1b29b608690fa2bea957cf61c33e65eae74369b9c24af8d69e65611768a7a01b) |

Everything else PACTA has deployed is in [docs/CONTRACTS_AND_TRANSACTIONS.md](docs/CONTRACTS_AND_TRANSACTIONS.md).

<details>
<summary><strong>Pact escrow functions</strong></summary>

```
create_agreement(investor, trader, token, capital, bond, milestones, profit_share_bps, duration) -> u64
post_bond(agreement_id)
deposit_capital(agreement_id)
release_milestone(agreement_id) -> i128
complete(agreement_id)
emergency_refund(agreement_id)
cancel(agreement_id)
reclaim_bond(agreement_id)
get_agreement(agreement_id) -> Agreement
get_reputation(trader) -> Reputation
get_count() -> u64
```

The contract uses older names: `investor` is the sender and `trader` is the recipient. `profit_share_bps` is informational and not used by the app. Amounts are in base units with 7 decimals. Full specification: [PRD.md](PRD.md).

</details>

## Architecture

```mermaid
flowchart TB
  subgraph Browser
    UI[React app] --> AD[ChainAdapter]
    UI --> EB[Escrow bindings]
  end
  AD --> ST[Stellar network]
  EB --> ST
  UI --> API[Vercel functions]
  API -->|pays fees| ST
  API --> DB[(Supabase: hashes and statuses, no money)]
  API --> SMS[SMS provider]
  API --> AI[Gemini]
  ST --- C1[Pact escrow]
  ST --- C2[Passkey wallets and factory]
```

- **The contracts hold the money, not a server.** The server functions in `api/` pay fees, look up phone numbers, handle identity checks and write the Risk Lens text. None of them can move a user's funds.
- **Wallet screens use one interface,** `ChainAdapter`, and never call the Stellar SDK directly. [More](docs/architecture/chain-adapter.md)
- **No secrets in the browser.** A passkey's private key stays with the user's device or password manager. The browser remembers only the credential id and public key.

| Layer | Tech |
|---|---|
| Contracts | Rust, `soroban-sdk`, Stellar CLI |
| App | React, Vite, TypeScript, Tailwind CSS, installable as a PWA |
| Passkeys | WebAuthn (P-256), checked on-chain by the wallet contract |
| External wallets | Stellar Wallets Kit (Freighter, xBull, Hana) |
| Server | Vercel functions, Supabase (Postgres) |
| SMS | UniSMS, or any HTTP gateway |
| Risk Lens | Google Gemini (`gemini-2.5-flash`), server side |
| Analytics | Vercel Analytics and Speed Insights |

```
contracts/
  pacta-escrow/           the Pact contract
  pacta-wallet/           the passkey wallet contract
  pacta-wallet-factory/   creates passkey wallets
packages/pacta/           generated TypeScript bindings for the escrow
api/                      server functions: relay, phone, kyc, risk-lens
frontend/                 the app and landing page
supabase/migrations/      database schema
scripts/                  deploy and check scripts
docs/                     guides, brand, evidence
```

## Getting started

You need [Node.js](https://nodejs.org/) 24. To work on the contracts, you also need [Rust](https://rustup.rs/) 1.91 or newer with the `wasm32v1-none` target, and the [Stellar CLI](https://developers.stellar.org/docs/tools/cli) 26 or newer.

```bash
git clone https://github.com/zazazzz-exe/PACTA.git
cd PACTA
npm install
npm --prefix packages/pacta install
npm --prefix packages/pacta run build
npm --prefix frontend install
npm --prefix frontend run dev
```

The app opens at `http://localhost:5173` and uses the testnet contracts above. `npm run dev` does not run the server functions, so creating a passkey wallet, paying by phone, the identity check and the Risk Lens need `vercel dev` with the settings below. You can still connect Freighter, xBull or Hana without them.

### Settings

Copy [`.env.example`](.env.example) to `.env` and fill in the parts you need. It explains every setting. Never commit real values.

| Feature | Settings |
|---|---|
| Sign-in sessions and identity check | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_JWT_SECRET`, `KYC_HASH_SECRET`, `KYC_PROVIDER` |
| Fee relayer and passkey wallet creation | `RELAYER_SECRET_KEY` |
| Pay by phone | `PHONE_PEPPER`, `SMS_PROVIDER`, `UNISMS_API_KEY`, `UNISMS_SENDER_ID` |
| Risk Lens | `GEMINI_API_KEY` |

Contract addresses and network settings are in `frontend/src/lib/config.ts`. To deploy your own copy to testnet, use `scripts/deploy.sh` for the escrow and `scripts/deploy-wallet.sh` for the passkey wallet.

## Testing and deployment

```bash
# Contracts. Build first: the factory tests use the compiled wallet.
cargo build --release --target wasm32v1-none --workspace
cargo test --workspace

# Server functions
npm run typecheck
npm test

# App, including the color contrast check
npm --prefix frontend test
npm --prefix frontend run build
```

[GitHub Actions](.github/workflows/ci.yml) tests the contracts and builds the app on every pull request. Vercel publishes `main` to [getpacta.app](https://www.getpacta.app).

## Roadmap

**Working on testnet now:** passkey wallets, sponsored fees, pay by phone number, Pacts, Risk Lens.

**Next**
- Send money to a phone number that has no PACTA wallet yet. The recipient claims it after signing up, or the sender takes it back.
- End-to-end tests and user guides.

**Later**
- In-house identity checks with human review, and zero-knowledge proofs of identity and reputation
- Savings with variable earnings, which are not guaranteed
- Mini apps such as paluwagan, split bill and invoices
- Cash in and cash out through licensed partners
- Independent audit, then mainnet

## Documentation

| | |
|---|---|
| [PRD.md](PRD.md) | Product and contract specification |
| [Passkey wallet](docs/passkey-wallet.md) | How the wallet contract and backup passkeys work |
| [Fee relayer](docs/fee-relayer.md) | What is sponsored, and the limits |
| [Pay by phone](docs/pay-by-phone.md) | The phone directory and its privacy rules |
| [Identity check](docs/kyc.md) | Flow, data stored, and erasure |
| [Audit brief](docs/AUDIT_BRIEF.md) | Scope and notes for an independent auditor |
| [Brand guide](docs/brand/BRAND.md) | Logo, colors and usage |
| [Evidence](docs/evidence) | Proof for each finished deliverable |

## Team

| | |
|---|---|
| **Zarrah Exekiel Valles** | Founder |
| **Jecyn Vallirie Turbanos** | Co-founder |

Made in the Philippines.

## License

[MIT](LICENSE)
