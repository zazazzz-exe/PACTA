# D1: passkey smart wallet (contract)

How it works: [passkey-wallet.md](../passkey-wallet.md)

## Contract tests
`cargo test -p pacta-wallet -p pacta-wallet-factory`, 2026-12-24, commit 24bfd85:

```
     Running unittests src\lib.rs (target\debug\deps\pacta_wallet-0f7c2038b9d9a8e3.exe)
running 18 tests
test test::base64url_matches_the_standard ... ok
test test::a_high_s_signature_is_refused ... ok
test test::a_wrong_challenge_fails ... ok
test test::an_unknown_passkey_fails ... ok
test test::adds_and_removes_emit_events ... ok
test test::a_valid_passkey_signature_passes ... ok
test test::duplicates_and_malformed_signers_are_refused ... ok
test test::a_wrong_signature_fails ... ok
test test::signed_data_cannot_be_changed_afterwards ... ok
test test::signer_changes_need_a_current_passkey ... ok
test test::the_device_must_verify_the_user ... ok
test test::only_a_passkey_sign_in_is_accepted ... ok
test test::the_last_passkey_cannot_be_removed ... ok
test test::a_second_passkey_can_sign_and_a_removed_one_cannot ... ok
test test::using_the_wallet_keeps_it_alive ... ok
test test::the_signer_list_matches_after_adds_and_removes ... ok
test test::the_wallet_can_hold_and_send_a_token ... ok
test test::official_webauthn_vectors ... ok
test result: ok. 18 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.18s
     Running unittests src\lib.rs (target\debug\deps\pacta_wallet_factory-b724e052f34882bf.exe)
running 5 tests
test test::creates_the_wallet_at_the_predicted_address ... ok
test test::a_malformed_passkey_creates_nothing ... ok
test test::creating_it_again_returns_the_same_wallet_and_changes_nothing ... ok
test test::each_passkey_gets_its_own_wallet ... ok
test test::the_compiled_wallet_checks_passkeys ... ok
test result: ok. 5 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.10s
```

The frozen escrow is unchanged: `pacta_escrow.wasm` built before and after adding the
new crates has the same SHA-256,
`4ef549c6c138293b52cbd9e459e65b086be0ffc2412123a0682044a43a95a764`.
