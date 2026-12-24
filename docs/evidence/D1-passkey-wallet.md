# D1: passkey smart wallet (contract)

How it works: [passkey-wallet.md](../passkey-wallet.md)

## On Stellar testnet (2026-12-24)

| Item | Value |
|---|---|
| Factory contract | [CA7T6IFUAUPDVPQUMEVQD2EYRIAV3UN3WNGI5PO7NPFQMALM4FFPESXA](https://stellar.expert/explorer/testnet/contract/CA7T6IFUAUPDVPQUMEVQD2EYRIAV3UN3WNGI5PO7NPFQMALM4FFPESXA) |
| Factory Wasm hash | `78c7b29c55c0ed61f020ce7a95ca3bb619885b640947053c6a9a7fabbe53136a` |
| Wallet Wasm hash | `d4a28dcfcfcda511b7ac026044713fd4abd77aaaa145fe74363b8000b4141b17` |
| Wallet code upload | [597e3a8c...c026](https://stellar.expert/explorer/testnet/tx/597e3a8cb7d191e2602345663e70d72cc4df98fe6041baf47778a7d266bdc026) |
| Factory deploy | [affda824...5ef1](https://stellar.expert/explorer/testnet/tx/affda82432057d68123e3440c300b4568b617e675b67fbae73faf528bcfa5ef1) |
| Shared code rent, 90 days | [6990847f...cde5](https://stellar.expert/explorer/testnet/tx/6990847f682407d8c0a95674a975b24f8bc922325b845fa22223ef363710cde5), [aa5d808c...917c](https://stellar.expert/explorer/testnet/tx/aa5d808c6d6e65820d8c21ed46eadda8506fc30f39462cf33d0f202ccbed917c) |

An earlier factory, `CAJTKOEYJVT2G7TAUGIGFX2J7OMDQVPRYUSQ6CBWGEQ7FTKZJHXVU2OF`, is unused: it
made the first user pay the rent for the shared code (about 13 XLM), which the
relayer's 1 XLM cap refused.

## First passkey wallet, fees paid by the relayer
Created with a real passkey (Windows) through `POST /api/relay?action=create-wallet`,
with the relayer code running on a team computer.

| Item | Value |
|---|---|
| Wallet | [CDZISF2AH4YFKALLRQNHCNUUSRJHLOJ32CJXRV4FRTAOW5O5BE65WIXJ](https://stellar.expert/explorer/testnet/contract/CDZISF2AH4YFKALLRQNHCNUUSRJHLOJ32CJXRV4FRTAOW5O5BE65WIXJ) |
| Fee-bump transaction (created the wallet) | [7e1e1279...9ef7](https://stellar.expert/explorer/testnet/tx/7e1e1279b2761dc894970a30ea348d20f8fc786375610b5d96f98b77cb719ef7) |
| Inner transaction | `409657049914d766421c49369628f8081ef03cf0e0d657546877afd31b9ced1b` |
| Fee, paid by the PACTA sponsor `GANPQPPW...DNS6` | 0.0594820 XLM |

Checked on the network afterwards: the transaction succeeded, and `signers()` returns
one signer, whose credential id and public key are the passkey's. This wallet's passkey
belongs to `localhost`, so it is for evidence only. Approving a payment with a passkey
on testnet is Week 2 work and is not shown here.

## Contract tests
`cargo test -p pacta-wallet -p pacta-wallet-factory`, commit 66ccbe9, 24 passed:

```
running 18 tests
test test::base64url_matches_the_standard ... ok
test test::a_wrong_challenge_fails ... ok
test test::an_unknown_passkey_fails ... ok
test test::adds_and_removes_emit_events ... ok
test test::duplicates_and_malformed_signers_are_refused ... ok
test test::a_high_s_signature_is_refused ... ok
test test::a_valid_passkey_signature_passes ... ok
test test::a_wrong_signature_fails ... ok
test test::signer_changes_need_a_current_passkey ... ok
test test::the_last_passkey_cannot_be_removed ... ok
test test::the_device_must_verify_the_user ... ok
test test::signed_data_cannot_be_changed_afterwards ... ok
test test::only_a_passkey_sign_in_is_accepted ... ok
test test::a_second_passkey_can_sign_and_a_removed_one_cannot ... ok
test test::using_the_wallet_keeps_it_alive ... ok
test test::the_signer_list_matches_after_adds_and_removes ... ok
test test::the_wallet_can_hold_and_send_a_token ... ok
test test::official_webauthn_vectors ... ok
test result: ok. 18 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.41s
running 6 tests
test test::creating_it_again_returns_the_same_wallet_and_changes_nothing ... ok
test test::creates_the_wallet_at_the_predicted_address ... ok
test test::each_passkey_gets_its_own_wallet ... ok
test test::a_malformed_passkey_creates_nothing ... ok
test test::the_compiled_wallet_checks_passkeys ... ok
test test::users_never_pay_rent_for_the_shared_code ... ok
test result: ok. 6 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.33s
```

The frozen escrow is unchanged: `pacta_escrow.wasm` built before and after adding the
new crates has the same SHA-256,
`4ef549c6c138293b52cbd9e459e65b086be0ffc2412123a0682044a43a95a764`.
