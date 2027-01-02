# Contracts, wallets and transactions

Everything PACTA has deployed on **Stellar testnet**, with links to Stellar Expert.
Checked against the network on 2026-12-24, with Week 2 entries added on 2027-01-02. This file covers testnet only, not mainnet.
The XLM here is free test money.

## In use now

| What | Address |
|---|---|
| Pact escrow contract | [CDES4GTFPX3QLQYGNK3MEE2HKXSNS23KR5UDDURSBE4TJKAZYJP4BPI5](https://stellar.expert/explorer/testnet/contract/CDES4GTFPX3QLQYGNK3MEE2HKXSNS23KR5UDDURSBE4TJKAZYJP4BPI5) |
| Passkey wallet factory | [CA7T6IFUAUPDVPQUMEVQD2EYRIAV3UN3WNGI5PO7NPFQMALM4FFPESXA](https://stellar.expert/explorer/testnet/contract/CA7T6IFUAUPDVPQUMEVQD2EYRIAV3UN3WNGI5PO7NPFQMALM4FFPESXA) |
| First passkey wallet (evidence) | [CDZISF2AH4YFKALLRQNHCNUUSRJHLOJ32CJXRV4FRTAOW5O5BE65WIXJ](https://stellar.expert/explorer/testnet/contract/CDZISF2AH4YFKALLRQNHCNUUSRJHLOJ32CJXRV4FRTAOW5O5BE65WIXJ) |
| Deployer account | [GCO474RPUM4AOF5T4JA55YIFJKP5B3743F6AXD5M65WBB4SNLFTL43PS](https://stellar.expert/explorer/testnet/account/GCO474RPUM4AOF5T4JA55YIFJKP5B3743F6AXD5M65WBB4SNLFTL43PS) |
| Fee sponsor account | [GANPQPPWGTIQKO36E3BNHJHSBC44MDHSVDU4GRSGP3FCRZH45Y3DDNS6](https://stellar.expert/explorer/testnet/account/GANPQPPWGTIQKO36E3BNHJHSBC44MDHSVDU4GRSGP3FCRZH45Y3DDNS6) |

## Needs attention
1. **Rent on the Pact escrow runs out around March 24, 2027.** It ran out once, in
   December 2026, and was restored on 2026-12-24. Renew it before then with
   `stellar contract extend`, for both the contract id and its Wasm hash. Pacts that
   were not used for 30 days are archived on their own: they are not lost, and the next
   transaction on one pays a little extra to restore it.
2. **Passkey wallet rent runs out around March 24, 2027.** Renew the shared code before
   then: [passkey-wallet.md](passkey-wallet.md#rent).
3. **Testnet can be reset**, which erases everything here. Keep a screenshot next to
   every link used as evidence.
4. **An independent audit is required before mainnet**, for the escrow and the wallet.

## Contracts

### Pact escrow (`contracts/pacta-escrow`)

| Version | Contract | Deployed | Status |
|---|---|---|---|
| 3 | [CDES4GTFPX3QLQYGNK3MEE2HKXSNS23KR5UDDURSBE4TJKAZYJP4BPI5](https://stellar.expert/explorer/testnet/contract/CDES4GTFPX3QLQYGNK3MEE2HKXSNS23KR5UDDURSBE4TJKAZYJP4BPI5) | 2026-11-19 | **In use** |
| 2 | [CAY6BQEORTLX5F2PDPQAUTQGJ46JUN3JP7U22Q2U3DLVFNOVNXIDCTBM](https://stellar.expert/explorer/testnet/contract/CAY6BQEORTLX5F2PDPQAUTQGJ46JUN3JP7U22Q2U3DLVFNOVNXIDCTBM) | 2026-07-26 | Replaced, archived |
| 1 | [CBLSIW2L5BV2KOM73EGXPZBO7DCVVW5TF2ROMYJZSZUTMSMGIFFEL3HL](https://stellar.expert/explorer/testnet/contract/CBLSIW2L5BV2KOM73EGXPZBO7DCVVW5TF2ROMYJZSZUTMSMGIFFEL3HL) | 2026-06-30 | Replaced, archived |

| Version | Wasm hash | Code upload | Contract deploy |
|---|---|---|---|
| 3 | `3c24a3763bc454581ff1c422b9ec7e981e05b1c5e685f2177cdf960d55ff105e` | [91156fb5...3b8c](https://stellar.expert/explorer/testnet/tx/91156fb56eb86fc92e3f70dbdafe0ee6101fc44a947c8f6db3be6e2bdd353b8c) | [0d0d3a84...0e67](https://stellar.expert/explorer/testnet/tx/0d0d3a8489ee35522fed8bd6d14d89ec64fc479e7fb9c6ec64f0f3c1c33c0e67) |
| 2 | `acd75d10567e7e4fcb3ed58b603d976c772a058b1ab1422ad142ac2b3c0696e4` | [4c5f775c...cfde](https://stellar.expert/explorer/testnet/tx/4c5f775c03ecb9584a444d41cde606de2e5a263d2d712c461efe105b3830cfde) | [c50f3ea4...35b0](https://stellar.expert/explorer/testnet/tx/c50f3ea4349cadbf46cbad0a6cdbc204644d9fe9664f26c35e17c954169d35b0) |
| 1 | `f67e176643353befd43050295692c3d7881d12413556f908a4edd70e185a1100` | [b8d1c401...c994](https://stellar.expert/explorer/testnet/tx/b8d1c401e8765cd18f0f8c25e2df93c190ac5faa4f308d54886679d270f4c994) | [4477d331...2c04](https://stellar.expert/explorer/testnet/tx/4477d33189f5595d06cc6d8c0eeb89d910c761c05821bdfb9c70194e3b8d2c04) |

| Version 3 rent (2026-12-24, 14.0 XLM in total) | Transaction |
|---|---|
| Restore the contract | [1f63abcf...04be](https://stellar.expert/explorer/testnet/tx/1f63abcf254380b36a4b21e80ab164c5ec6550fccdfb4330ec7416432a0104be) |
| Restore its code | [1d4300b7...e2ae](https://stellar.expert/explorer/testnet/tx/1d4300b71a9628defd05b73e2e908a1a3a816f918a7af01d21fd1e1f4cfbe2ae) |
| 90 days of rent, contract | [5c9730c9...3c4e](https://stellar.expert/explorer/testnet/tx/5c9730c94a1a8178ba34711deca3247a063ab248088a2390b9b654737a503c4e) |
| 90 days of rent, code | [40013840...ce9c](https://stellar.expert/explorer/testnet/tx/400138400aa6200d3595ddaa1dc4cd9dbcdcf2ae0429545fd47f4c3d5c2ace9c) |

Version 3 is the testnet build, which allows Pacts as short as 60 seconds. Only the
default build (1 day minimum) may ever go to mainnet: [AUDIT_BRIEF.md](AUDIT_BRIEF.md).

### Passkey wallet (`contracts/pacta-wallet`, `contracts/pacta-wallet-factory`)

| What | Contract | Wasm hash | Status |
|---|---|---|---|
| Factory | [CA7T6IFUAUPDVPQUMEVQD2EYRIAV3UN3WNGI5PO7NPFQMALM4FFPESXA](https://stellar.expert/explorer/testnet/contract/CA7T6IFUAUPDVPQUMEVQD2EYRIAV3UN3WNGI5PO7NPFQMALM4FFPESXA) | `78c7b29c55c0ed61f020ce7a95ca3bb619885b640947053c6a9a7fabbe53136a` | **In use** |
| First factory | [CAJTKOEYJVT2G7TAUGIGFX2J7OMDQVPRYUSQ6CBWGEQ7FTKZJHXVU2OF](https://stellar.expert/explorer/testnet/contract/CAJTKOEYJVT2G7TAUGIGFX2J7OMDQVPRYUSQ6CBWGEQ7FTKZJHXVU2OF) | `279c1787bf43085b91c68e9629a38961be8b58730e89bbdb117315f1f6dfc23b` | Unused. It charged the first user the rent for the shared code |
| Wallet code, one contract per user | see Wallets below | `d4a28dcfcfcda511b7ac026044713fd4abd77aaaa145fe74363b8000b4141b17` | **In use** |

| Step (2026-12-24) | Transaction |
|---|---|
| Wallet code upload | [597e3a8c...c026](https://stellar.expert/explorer/testnet/tx/597e3a8cb7d191e2602345663e70d72cc4df98fe6041baf47778a7d266bdc026) |
| Factory code upload | [eca64801...4aa2](https://stellar.expert/explorer/testnet/tx/eca64801d8f27b05176092b9de4a1dedadd3a2a8b2ce94fb5a0de5734dc04aa2) |
| Factory deploy | [affda824...5ef1](https://stellar.expert/explorer/testnet/tx/affda82432057d68123e3440c300b4568b617e675b67fbae73faf528bcfa5ef1) |
| 90 days of rent, wallet code (7.10 XLM) | [6990847f...cde5](https://stellar.expert/explorer/testnet/tx/6990847f682407d8c0a95674a975b24f8bc922325b845fa22223ef363710cde5) |
| 90 days of rent, factory code (4.38 XLM) | [aa5d808c...917c](https://stellar.expert/explorer/testnet/tx/aa5d808c6d6e65820d8c21ed46eadda8506fc30f39462cf33d0f202ccbed917c) |
| First factory: wallet code upload | [bace41d6...3171](https://stellar.expert/explorer/testnet/tx/bace41d6ec844ca4ebd8fef9a727e8ad436a00ee1c58cef9c5dd7ffb3d443171) |
| First factory: factory code upload | [939b3387...d2ef](https://stellar.expert/explorer/testnet/tx/939b338747b745ddc1023bb13e0b4f7759d5b7a83ef0888e1b7a0ca0bfa8d2ef) |
| First factory: deploy | [8bc10283...f2a6](https://stellar.expert/explorer/testnet/tx/8bc10283d264c76f3b9a255fd8206fec74ad394e769cee758958bc687c97f2a6) |

### Tokens we use, not ours

| Token | Contract |
|---|---|
| Test XLM (settles Pacts on testnet) | [CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC](https://stellar.expert/explorer/testnet/contract/CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC) |
| Test USDC | [CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) |

## Wallets and accounts

### Passkey wallets

| Wallet | Created by | Fee | Notes |
|---|---|---|---|
| [CDZISF2AH4YFKALLRQNHCNUUSRJHLOJ32CJXRV4FRTAOW5O5BE65WIXJ](https://stellar.expert/explorer/testnet/contract/CDZISF2AH4YFKALLRQNHCNUUSRJHLOJ32CJXRV4FRTAOW5O5BE65WIXJ) | [7e1e1279...9ef7](https://stellar.expert/explorer/testnet/tx/7e1e1279b2761dc894970a30ea348d20f8fc786375610b5d96f98b77cb719ef7) (fee-bump) | 0.0594820 XLM, paid by the sponsor | Evidence only: its passkey belongs to `localhost`, so it will not work on getpacta.app |
| [CBKAHZXW7YOWDTHC7P6FQ3E7QC6RF6U2PA3GT43QUIJFHQ5K7WTKWJSD](https://stellar.expert/explorer/testnet/contract/CBKAHZXW7YOWDTHC7P6FQ3E7QC6RF6U2PA3GT43QUIJFHQ5K7WTKWJSD) | [00f27736...4d64](https://stellar.expert/explorer/testnet/tx/00f27736fc60a0235ad26cd19c3e446b3b80a8044a0753af43489351ce534d64) | 0.0922165 XLM, paid by the sponsor | Week 2 test: a full Pact with 0 XLM |
| [CD7B2ZC7U5CURFV4A4AFTLZY3RFAIIR62LJUPS5DEN4K6MBBISQTGM5F](https://stellar.expert/explorer/testnet/contract/CD7B2ZC7U5CURFV4A4AFTLZY3RFAIIR62LJUPS5DEN4K6MBBISQTGM5F) | [9f8217b2...ac88](https://stellar.expert/explorer/testnet/tx/9f8217b263e6649a07ef984e91d70868efc5c4a9c21448f8b5375310dda3ac88) | paid by the sponsor | Week 2 test: backup passkey and a lost device |
| [CAXNEZVJOBNWD7ZIP4XXHPEGEKN26OGKTGLVLNMFX3GERAI23GNIWDZO](https://stellar.expert/explorer/testnet/contract/CAXNEZVJOBNWD7ZIP4XXHPEGEKN26OGKTGLVLNMFX3GERAI23GNIWDZO) | [49376099...7e31](https://stellar.expert/explorer/testnet/tx/49376099ff6e7958ab39500243f328b332ddc643bc7f686af0e5386701837e31) | 0.0790565 XLM, paid by the sponsor | Week 2 test on getpacta.app: a full Pact with 0 XLM |

The Week 2 wallets used test passkeys from a desktop browser. Three more were created
while repeating those tests and are not used as evidence.

The first wallet's inner transaction is `409657049914d766421c49369628f8081ef03cf0e0d657546877afd31b9ced1b`.

### PACTA accounts

| Account | What it does |
|---|---|
| [GCO474RPUM4AOF5T4JA55YIFJKP5B3743F6AXD5M65WBB4SNLFTL43PS](https://stellar.expert/explorer/testnet/account/GCO474RPUM4AOF5T4JA55YIFJKP5B3743F6AXD5M65WBB4SNLFTL43PS) | Deploys the contracts and pays their shared rent. Admin of the escrow |
| [GANPQPPWGTIQKO36E3BNHJHSBC44MDHSVDU4GRSGP3FCRZH45Y3DDNS6](https://stellar.expert/explorer/testnet/account/GANPQPPWGTIQKO36E3BNHJHSBC44MDHSVDU4GRSGP3FCRZH45Y3DDNS6) | Pays network fees for users through the relayer: [fee-relayer.md](fee-relayer.md) |
| [GDUGWPKOEVBAN23IMK6YJUB4WZQ2FMFTZJYTGOQAJYZ2JDSIPYAQJSND](https://stellar.expert/explorer/testnet/account/GDUGWPKOEVBAN23IMK6YJUB4WZQ2FMFTZJYTGOQAJYZ2JDSIPYAQJSND)<br>[GB4W6IUMG7NULCO7OZ3WRSGIMMUKRWEUFTQFKML775HONWLHISJEEXGF](https://stellar.expert/explorer/testnet/account/GB4W6IUMG7NULCO7OZ3WRSGIMMUKRWEUFTQFKML775HONWLHISJEEXGF)<br>[GAT3IVUZMW5MWFAEKVL7YZQKAUPLSOM3BRZ26QHV4U7GGWO33LS4KRHC](https://stellar.expert/explorer/testnet/account/GAT3IVUZMW5MWFAEKVL7YZQKAUPLSOM3BRZ26QHV4U7GGWO33LS4KRHC)<br>[GBIU64DZRBG6H5OJNUMIT3QFBDX2QVK2PE3UO7235EPVDAXOGL6TZGIH](https://stellar.expert/explorer/testnet/account/GBIU64DZRBG6H5OJNUMIT3QFBDX2QVK2PE3UO7235EPVDAXOGL6TZGIH)<br>[GDJ6LFN36WKRWMTJM4427E4G4HSBPVT75O5I7EFQM5ZUG57Z4VNA42NV](https://stellar.expert/explorer/testnet/account/GDJ6LFN36WKRWMTJM4427E4G4HSBPVT75O5I7EFQM5ZUG57Z4VNA42NV) | Channel accounts, 0 XLM each: the relayer sends passkey wallet calls from them |

Their secret keys are never written here or anywhere in the repo. Users' own wallets
are not listed, for their privacy.

## Relayer transactions

| Date | What | Transaction |
|---|---|---|
| 2026-11-21 | First sponsored account setup (0 XLM needed) | [95188c62...6b41](https://stellar.expert/explorer/testnet/tx/95188c625669e667fa34a1f829353aaaf60305a190363c728af39044e2636b41) |
| 2026-12-24 | First passkey wallet | [7e1e1279...9ef7](https://stellar.expert/explorer/testnet/tx/7e1e1279b2761dc894970a30ea348d20f8fc786375610b5d96f98b77cb719ef7) |
| 2027-01-02 | Five channel accounts created | [e2a86b13...ea01](https://stellar.expert/explorer/testnet/tx/e2a86b13541b2bacb620e17d1c0b87383a455493e992d83d0d5bba14317dea01) |
| 2027-01-02 | First payment approved with a passkey (0.5 USDC) | [7a1ad421...8ec1](https://stellar.expert/explorer/testnet/tx/7a1ad4218f407388bfea1d4939d05dce4264c6943050e7e909424adf78d08ec1) |

## Escrow test calls
Sent by the deployer account. Pacts made by other wallets are on each contract's
Stellar Expert page.

### Version 3 (2026-11-19)

| # | Call | Transaction |
|---|---|---|
| 1 | `create_agreement` | [6b17cd8f...ffbb](https://stellar.expert/explorer/testnet/tx/6b17cd8f6c171b3444d82bcb4c9fb4c93a83e3ce91d227b8a5748dde7ea2ffbb) |
| 2 | `create_agreement` | [dd096925...31cc](https://stellar.expert/explorer/testnet/tx/dd096925745c4d7fc242455951317c857614e9d6d69d9aed83142bad648731cc) |
| 3 | `create_agreement` | [b4ee7b69...9ea2](https://stellar.expert/explorer/testnet/tx/b4ee7b696188e23575ad3a78ab38a3463f9193be87ed1dc27b62a4daca479ea2) |

### Full test Pact (2026-12-26)

Pact #6 on version 3, run from creation to completion with two throwaway accounts to
measure fees. All six transactions and their fees are in
[evidence/landing-fees.md](evidence/landing-fees.md).

### First Pact from a passkey wallet (2027-01-02)

Pact #7 on version 3, from creation to completion, by a passkey wallet with 0 XLM. All
its transactions are in [evidence/D1-passkey-wallet.md](evidence/D1-passkey-wallet.md).

### First Pact from a passkey wallet on the live site (2027-01-02)

Pact #8 on version 3, from creation to completion, on getpacta.app. Its transactions are
in [evidence/D1-passkey-wallet.md](evidence/D1-passkey-wallet.md).

### Version 2 (2026-07-26)

| # | Call | Transaction |
|---|---|---|
| 1 | `create_agreement` | [4fd877cf...7181](https://stellar.expert/explorer/testnet/tx/4fd877cf5b7dbb507e2c30f4e58f2858c6f05f35282faca0116f2e5fc9677181) |
| 2 | `deposit_capital` | [0055b62d...2799](https://stellar.expert/explorer/testnet/tx/0055b62dd52c1995b42e79ecd94ddc6c71bacd5c2d6c589158d3fb3943cc2799) |
| 3 | `release_milestone` | [1d8576a8...296b](https://stellar.expert/explorer/testnet/tx/1d8576a8c1c2a966a6636b8a1575f95d8707b89f12adbf2b9a2cba2c93ff296b) |
| 4 | `get_agreement` | [17408d55...89b7](https://stellar.expert/explorer/testnet/tx/17408d55ca4ef5f1283888f2459086a214261586b8576488786130c89b6589b7) |
| 5 | `create_agreement` | [428ec530...d08c](https://stellar.expert/explorer/testnet/tx/428ec530d20abf4d79386c77407d92a8c982ae75954183f2677002bc2728d08c) |

### Version 1 (2026-06-30)

| # | Call | Transaction |
|---|---|---|
| 1 | `create_agreement` | [753cada9...9948](https://stellar.expert/explorer/testnet/tx/753cada97c1a0be210da70f65498ffbfb4bab3cba27528a241c3beaffa1b9948) |
| 2 | `deposit_capital` | [fb7bdf19...4b7b](https://stellar.expert/explorer/testnet/tx/fb7bdf195c38acc242b7be6f8abd842212ef1bacdec95a32d9c33ef6cca54b7b) |
| 3 | `release_milestone` | [140b5910...d38d](https://stellar.expert/explorer/testnet/tx/140b59101a84e15351eb3cac905c67aed17b66ea22adabb6c9bf07138b0dd38d) |
| 4 | `emergency_refund` | [4a234342...c840](https://stellar.expert/explorer/testnet/tx/4a234342cc90c99cc14e0f7f897bc4e4260abcaf998940d5c0359c773235c840) |
| 5 | `create_agreement` | [c4589578...881d](https://stellar.expert/explorer/testnet/tx/c4589578fb4f770eb6987d865c32abaafbf85d85db383e147c0d3d670d1c881d) |
| 6 | `deposit_capital` | [f76cdbd9...9e38](https://stellar.expert/explorer/testnet/tx/f76cdbd9b99bcf52eab01aff47582f317a6d5a71a8043bbb79e8e272d45e9e38) |
| 7 | `release_milestone` | [481f8dfe...6dad](https://stellar.expert/explorer/testnet/tx/481f8dfea9d932cc348221a124518d141ba9a440eb4c7531226ba13c19ea6dad) |
| 8 | `release_milestone` | [84940f9c...f85c](https://stellar.expert/explorer/testnet/tx/84940f9c928e69bc7486a60bc997eed97c3068768182549c48007b133c02f85c) |
| 9 | `complete` | [6dbb2588...ac40](https://stellar.expert/explorer/testnet/tx/6dbb25888823b8144968a2c4eb568ab74d19f076758cb081767f2203d54fac40) |
| 10 | `create_agreement` | [799a6416...0877](https://stellar.expert/explorer/testnet/tx/799a64168a53e2e69e993363918b0fd48cb6bdbac4ced95957753766c6aa0877) |
| 11 | `deposit_capital` | [9066e902...95d4](https://stellar.expert/explorer/testnet/tx/9066e902b1d806d57717774be05640afcd7b3ab3e3d629f33dea20f428f895d4) |
| 12 | `cancel` | [e51a5432...af23](https://stellar.expert/explorer/testnet/tx/e51a543274d0b5234eec10d0d70ffc6009a5e67fa45fd4c7329fbbdce65eaf23) |
| 13 | `create_agreement` | [05979c1f...398d](https://stellar.expert/explorer/testnet/tx/05979c1fc08854cb2d36bbfe7d43157f08337a1635d3db4043768441fb16398d) |
| 14 | `create_agreement` | [64872f0a...9142](https://stellar.expert/explorer/testnet/tx/64872f0a6231159d74d4f83a8cb625c6afce6e3181db31030ec3f191f6ee9142) |
| 15 | `deposit_capital` | [69dfbfa5...83a4](https://stellar.expert/explorer/testnet/tx/69dfbfa5318017dcdce6447e608258755c3a6686aca742b078af0c889c4983a4) |
| 16 | `create_agreement` | [29474e7a...8697](https://stellar.expert/explorer/testnet/tx/29474e7a3e5662eb90a12d9cf19bab3ab7a2ebf0ac11c7786d4a90b87e238697) |
| 17 | `deposit_capital` | [125d4e1c...8248](https://stellar.expert/explorer/testnet/tx/125d4e1c12adfd12147d479e84b1c4aa2ab4aff37992a7758be9925396268248) |

## Keeping this file current
Add a row whenever a contract is deployed, rent is renewed, or a wallet or transaction
is used as evidence. List public addresses only, never secret keys.
