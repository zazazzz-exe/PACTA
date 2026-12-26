# Network fees shown on the landing page

Measured on Stellar **testnet** on December 26, 2026, by running one real Pact
from start to finish on the escrow in use
([CDES4GTF...BPI5](https://stellar.expert/explorer/testnet/contract/CDES4GTFPX3QLQYGNK3MEE2HKXSNS23KR5UDDURSBE4TJKAZYJP4BPI5)).

- Pact #6: 30 test XLM, 3 test XLM bond, three milestones, one day deadline.
- Two throwaway accounts funded by the testnet faucet. Their keys were not kept.
- Each step was signed and paid directly, not through the relayer, so every number
  is what the network charged (`fee_charged` from Horizon).

| Step | Fee (XLM) | Transaction |
|---|---|---|
| Create the Pact | 0.0299272 | [eb9ce201...5113](https://stellar.expert/explorer/testnet/tx/eb9ce201549235d96e5f0ac78f9a758eaf1378dfa39794d579879e0064ea5113) |
| Post the bond | 0.0103238 | [abbd1c88...cd20](https://stellar.expert/explorer/testnet/tx/abbd1c88c478e03107c0524688819411493587b4b03c5cf0c5bae3fbbb0bcd20) |
| Deposit the payment | 0.0008898 | [ec738a63...05ec](https://stellar.expert/explorer/testnet/tx/ec738a63276a495583a744fbc898ad2230b4864c16dae07ecc06b9ebec2505ec) |
| Release milestone 1 | 0.0008406 | [cf1c4c11...c56b](https://stellar.expert/explorer/testnet/tx/cf1c4c11d6318d1cc863617304d378c797df2304c3d28bef62b2d5630662c56b) |
| Release milestone 2 | 0.0008406 | [1bc1d68e...6994](https://stellar.expert/explorer/testnet/tx/1bc1d68e7f7577839c272437df2d551fb61b9e949065d7064f932bb029766994) |
| Release milestone 3, bond returned | 0.0110458 | [79e4aeef...d120](https://stellar.expert/explorer/testnet/tx/79e4aeeff9d797033274f58a5b5c850e386d04a53d85e48c6de20a37554bd120) |
| **Whole Pact** | **0.0538678** | |

Creating a Pact and the final release cost more because they write new records and
pay their storage rent. Fees move with network use, so measure again before quoting
them elsewhere. When PACTA's relayer pays, its wrapper transaction adds a small
base fee on top.
