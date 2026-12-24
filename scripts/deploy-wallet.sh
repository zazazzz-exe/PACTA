#!/usr/bin/env bash
#
# Deploy the passkey wallet (contracts/pacta-wallet) and its factory
# (contracts/pacta-wallet-factory) to Stellar TESTNET.
#
#     bash scripts/deploy-wallet.sh            build, test, deploy
#     bash scripts/deploy-wallet.sh --check    build and test only, deploy nothing
#
# Run from the repo root. The network is fixed to testnet on purpose: there is no
# option for mainnet, which needs an independent audit first
# (docs/MAINNET_RUNBOOK.md). Each run creates a NEW factory, so passkeys get new
# wallet addresses: update the factory id where the script says.

set -euo pipefail

RPC_URL="https://soroban-testnet.stellar.org"
PASSPHRASE="Test SDF Network ; September 2015"
DEPLOYER="${DEPLOYER:-deployer}"   # local stellar identity, pays the fees
WASM_DIR="target/wasm32v1-none/release"
EXPLORER="https://stellar.expert/explorer/testnet"
CODE_LEDGERS=1555200               # 90 days

NET=(--rpc-url "$RPC_URL" --network-passphrase "$PASSPHRASE")

echo "==> Building"
stellar contract build --package pacta-wallet
stellar contract build --package pacta-wallet-factory

echo "==> Testing (must pass)"
cargo test -p pacta-wallet -p pacta-wallet-factory

hash_of() { sha256sum "$WASM_DIR/$1.wasm" | cut -d' ' -f1; }
WALLET_HASH="$(hash_of pacta_wallet)"
FACTORY_HASH="$(hash_of pacta_wallet_factory)"
echo "    wallet Wasm hash:  $WALLET_HASH"
echo "    factory Wasm hash: $FACTORY_HASH"

if [ "${1:-}" = "--check" ]; then
  echo "==> Check only: nothing was deployed."
  exit 0
fi

echo "==> Uploading the wallet code to testnet"
UPLOADED="$(stellar contract upload --wasm "$WASM_DIR/pacta_wallet.wasm" \
  --source-account "$DEPLOYER" "${NET[@]}" | tail -n 1)"
if [ "$UPLOADED" != "$WALLET_HASH" ]; then
  echo "ERROR: the network reports Wasm hash $UPLOADED, expected $WALLET_HASH." >&2
  exit 1
fi

echo "==> Deploying the factory to testnet"
FACTORY_ID="$(stellar contract deploy --wasm "$WASM_DIR/pacta_wallet_factory.wasm" \
  --source-account "$DEPLOYER" "${NET[@]}" \
  -- --wallet_wasm "$WALLET_HASH" | tail -n 1)"

# Every wallet shares this code, so the project pays its rent. The contracts renew
# only their own small entries. Repeat before it runs out (docs/passkey-wallet.md).
echo "==> Paying 90 days of rent for the shared code"
for hash in "$WALLET_HASH" "$FACTORY_HASH"; do
  stellar contract extend --wasm-hash "$hash" --durability persistent \
    --ledgers-to-extend "$CODE_LEDGERS" --source-account "$DEPLOYER" "${NET[@]}"
done

cat <<OUT

Deployed to testnet
  factory contract id: $FACTORY_ID
  factory Wasm hash:   $FACTORY_HASH
  wallet Wasm hash:    $WALLET_HASH
  $EXPLORER/contract/$FACTORY_ID

Next: set TESTNET_WALLET_FACTORY in api/_lib/relay/config.ts to the factory id.
OUT
