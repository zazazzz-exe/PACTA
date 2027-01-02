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

## App side on testnet, 2027-01-02 (Week 2)

Run with the app in a desktop browser and the relayer code from this branch, on one
computer. The passkeys came from the browser's built-in test authenticator, not a phone,
and the relayer used a temporary log instead of the database. The Pact steps called the
app's own wallet code directly, because the identity check for passkey wallets was not
built yet. The phone recording is a separate item.

### A full Pact from a wallet with 0 XLM
Wallet `CBKAHZXW7YOWDTHC7P6FQ3E7QC6RF6U2PA3GT43QUIJFHQ5K7WTKWJSD` (sender), recipient
`GB2LSAUMCPIITG7OY36IY2AWMCEXC5KFAMILDVY4YFOWMVZQWDPAAXYO` (an ordinary test account).
Balance before the Pact: 0 XLM and 3 USDC.

| Step | Signed by | Transaction |
|---|---|---|
| Create the wallet | relayer | [00f27736](https://stellar.expert/explorer/testnet/tx/00f27736fc60a0235ad26cd19c3e446b3b80a8044a0753af43489351ce534d64) |
| Send 0.5 USDC | passkey | [7a1ad421](https://stellar.expert/explorer/testnet/tx/7a1ad4218f407388bfea1d4939d05dce4264c6943050e7e909424adf78d08ec1) |
| Create Pact 7 (1 USDC, 0.2 USDC bond, 2 milestones) | passkey | [e06e2472](https://stellar.expert/explorer/testnet/tx/e06e247213d217a9cdd0b9e65b5d24a6b0286a0505fb17362b2d77a43424de9a) |
| Post bond | recipient's own key | [ee1b3703](https://stellar.expert/explorer/testnet/tx/ee1b3703ba51fedc92c2d58660beda183c150660a20732cc8a5d6db9f7c15d37) |
| Deposit | passkey | [b7e223e5](https://stellar.expert/explorer/testnet/tx/b7e223e5acd98c5d87ca040f7cddda3728852c78994d633e58587e8f1b494f0f) |
| Release milestone 1 | passkey | [0cd33d77](https://stellar.expert/explorer/testnet/tx/0cd33d77f136c03667ed969b9e697ca3dc8cc0550d662d2cfee7c8ec994ed5e8) |
| Release milestone 2, which completes the Pact | passkey | [2d6306f4](https://stellar.expert/explorer/testnet/tx/2d6306f4837ea4443fccb4381f386bb06934fe2fc1953328f1dc464ff20f36bb) |

Not run on testnet from a passkey wallet yet: post bond, refund, cancel and reclaim bond.
They use the same path and are covered by the relayer tests.

### The same on the live site, getpacta.app
Run on 2027-01-02 after release, through the app's own screens, in an automated desktop
browser with a test passkey. Wallet `CAXNEZVJOBNWD7ZIP4XXHPEGEKN26OGKTGLVLNMFX3GERAI23GNIWDZO`
(sender), recipient `GBUEBKSWD4YHKNKCMI6IWXVVIJF2EHUSWARNECZIBKVXDW7SIFZ6VU5K` (a test
account). The wallet held 0 XLM before, during and after.

| Step | Signed by | Transaction |
|---|---|---|
| Create the wallet | relayer | [49376099](https://stellar.expert/explorer/testnet/tx/49376099ff6e7958ab39500243f328b332ddc643bc7f686af0e5386701837e31) |
| Receive 3 USDC for the test | test account | [efc6912c](https://stellar.expert/explorer/testnet/tx/efc6912c766ba24f19dcdcaffb82cec86da9da8eff3bfafda678ba6e6b62d2bc) |
| Create Pact 8 (1 USDC, 0.2 USDC bond, 2 milestones) | passkey | [8f23c684](https://stellar.expert/explorer/testnet/tx/8f23c68432f57265801374b8ae358fdc70c0d90325132b23cba03fff5245b82d) |
| Post bond | recipient's own key | [fee7abcd](https://stellar.expert/explorer/testnet/tx/fee7abcd2bc99dfe9c83bc8715a4101d3d205809e29738bde0b86f7fb5dadbd7) |
| Deposit | passkey | [30b6d8c3](https://stellar.expert/explorer/testnet/tx/30b6d8c361c99d8a5bac3723b73f29db84c33c838be7249f08139dc4535fe539) |
| Release milestone 1 | passkey | [77475b57](https://stellar.expert/explorer/testnet/tx/77475b57f4df2f72163e0bcab9906544e8fffc5ad6ead83f215e083d937ce62a) |
| Release milestone 2, which completes the Pact | passkey | [1b29b608](https://stellar.expert/explorer/testnet/tx/1b29b608690fa2bea957cf61c33e65eae74369b9c24af8d69e65611768a7a01b) |

Anyone can open the finished Pact: https://www.getpacta.app/#/agreement/8

### Backup passkey and a lost device
Wallet `CD7B2ZC7U5CURFV4A4AFTLZY3RFAIIR62LJUPS5DEN4K6MBBISQTGM5F`.

| Step | Transaction |
|---|---|
| Create the wallet | [9f8217b2](https://stellar.expert/explorer/testnet/tx/9f8217b263e6649a07ef984e91d70868efc5c4a9c21448f8b5375310dda3ac88) |
| Add a backup passkey on a second authenticator | [ad9e4be6](https://stellar.expert/explorer/testnet/tx/ad9e4be64c9605fdf18d72e70b78f2967abcc9efcdeb69bbb3aea1117c215d71) |
| First authenticator and browser data removed; the backup alone opened the same wallet | no transaction |
| The backup removed the lost passkey | [2cbd2b4a](https://stellar.expert/explorer/testnet/tx/2cbd2b4a76df8953c6aabbe23f7d3fcc97ffcf18f28f0c5058cf224b3dfdc056) |

### Relayer channel accounts
Five accounts, holding 0 XLM, created in
[e2a86b13](https://stellar.expert/explorer/testnet/tx/e2a86b13541b2bacb620e17d1c0b87383a455493e992d83d0d5bba14317dea01).
