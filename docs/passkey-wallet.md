# Passkey smart wallet (contract)

A PACTA wallet is a Soroban contract account that only the owner's passkeys can
control. No seed phrase, no extension, and no key held by PACTA. Testnet only: it
needs an independent audit before mainnet.

| Crate | What it does |
|---|---|
| `contracts/pacta-wallet` | The wallet. One instance per user. |
| `contracts/pacta-wallet-factory` | Creates one wallet per passkey, at a predictable address. |

The escrow (`contracts/pacta-escrow`) is unchanged. To it, a wallet is an ordinary
`Address`.

## Wallet functions
| Function | Needs a passkey | What it does |
|---|---|---|
| `add_signer(credential_id, public_key)` | yes | Adds a passkey, up to 5. Emits `signer_added`. |
| `remove_signer(credential_id)` | yes | Removes a passkey, never the last one. Emits `signer_removed`. |
| `signers()` | no (read-only) | Lists the current passkeys: credential id and public key. |

All passkeys have equal rights. There is no admin, recovery key or upgrade function.

## What `__check_auth` accepts
One passkey assertion, and only if all of this holds:
1. The credential id is a current signer.
2. `clientDataJSON` starts with exactly
   `{"type":"webauthn.get","challenge":"<payload>"`, where `<payload>` is the
   base64url of the host's signature payload. That payload already covers the
   network, contract, function, arguments, expiry and a one-time nonce.
3. The device reports that the user was present **and** verified (fingerprint, face
   or PIN).
4. The P-256 signature is valid over
   `sha256(authenticatorData || sha256(clientDataJSON))`.

Clients must send the signature as `r || s` with a low `s`: browsers return DER and
often a high `s`, which the network refuses.

## Wallet address
`salt = sha256(credential_id || public_key)`, deployed by the factory. The public key
is part of it because credential ids are not secret: otherwise anyone who saw one
first could take that address with their own key.

Creating the same wallet again returns the existing address and changes nothing.

## Creating a wallet for free
`POST /api/relay?action=create-wallet` with `{ credentialId, publicKey }` (base64url).
See [fee-relayer.md](fee-relayer.md).

## Rent
Contracts on Stellar pay rent to stay in storage.
- **Each wallet's own entry** is renewed to 90 days when the wallet is created or used
  with less than 60 days left. It is small: hundredths of an XLM.
- **The wallet and factory code** is shared by every wallet and costs about 13 XLM for
  90 days at testnet prices on 2026-12-24. The project pays it, so no single user is
  charged for everyone. The deploy script pays the first 90 days. Before they run out,
  run this for both Wasm hashes:

```
stellar contract extend --wasm-hash <hash> --durability persistent \
  --ledgers-to-extend 1555200 --source-account deployer --network testnet
```

If the code rent lapses, no funds are lost: the code is archived and must be restored
before wallets work again.

## Known limits
- **Lost passkeys:** without any passkey the wallet cannot be opened. Add a second
  one. A recovery method is still an open decision (PRD 22.8).
- **Adding a wrong key:** the contract cannot check that a new public key is usable.
  The app must confirm that a new passkey can sign before the old one is removed.
- **No upgrades:** a new version means a new factory, and users moving their funds.

## Patterns used from other projects
- **OpenZeppelin Stellar smart accounts** (MIT): the list of WebAuthn checks. Ours
  compares the fixed start of `clientDataJSON` instead of parsing JSON.
- **passkey-kit** (MIT): the first passkey as a constructor argument.

No code was copied, and neither project is a dependency.

## Test and deploy
```
cargo build --release --target wasm32v1-none -p pacta-wallet
cargo test -p pacta-wallet -p pacta-wallet-factory
bash scripts/deploy-wallet.sh --check   # build and test only
bash scripts/deploy-wallet.sh           # testnet
```
The tests include every P-256 authentication example in the W3C WebAuthn Level 3
specification.
