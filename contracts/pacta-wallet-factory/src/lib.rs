#![no_std]
//! Creates one PACTA wallet (contracts/pacta-wallet) per passkey, at an address that
//! follows from the passkey alone, so the app can find the wallet again without a
//! database.
//!
//! The address is bound to the credential id AND the public key. A credential id is
//! not secret: if the address came from it alone, anyone who saw the id first could
//! create that wallet with a key of their own.
//!
//! Anyone may call `create`; the result depends only on the passkey. There is no
//! admin and the wallet code can never change: a new wallet version needs a new
//! factory.

use soroban_sdk::{
    contract, contractevent, contractimpl, contracttype, Address, Bytes, BytesN, Env,
};

const DAY_IN_LEDGERS: u32 = 17_280;
const LIVE_FOR: u32 = 90 * DAY_IN_LEDGERS;
const RENEW_BELOW: u32 = 60 * DAY_IN_LEDGERS;

#[contracttype]
enum DataKey {
    WalletWasm,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct WalletCreated {
    #[topic]
    pub wallet: Address,
    pub credential_id: Bytes,
}

#[contract]
pub struct PactaWalletFactory;

#[contractimpl]
impl PactaWalletFactory {
    /// `wallet_wasm`: hash of the uploaded wallet code. Fixed for good.
    pub fn __constructor(env: Env, wallet_wasm: BytesN<32>) {
        env.storage()
            .instance()
            .set(&DataKey::WalletWasm, &wallet_wasm);
    }

    /// Create the wallet for a passkey and return its address. If it already exists,
    /// nothing changes and the same address is returned, so a retry is safe.
    pub fn create(env: Env, credential_id: Bytes, public_key: BytesN<65>) -> Address {
        let deployer = env
            .deployer()
            .with_current_contract(salt(&env, &credential_id, &public_key));
        let wallet = deployer.deployed_address();
        if !wallet.exists() {
            deployer.deploy_v2(
                Self::wallet_wasm(env.clone()),
                (credential_id.clone(), public_key),
            );
            WalletCreated {
                wallet: wallet.clone(),
                credential_id,
            }
            .publish(&env);
        }
        // Only the factory's own entry: whoever creates a wallet must not pay the rent
        // for the shared code (scripts/deploy-wallet.sh renews it).
        env.deployer().extend_ttl_for_contract_instance(
            env.current_contract_address(),
            RENEW_BELOW,
            LIVE_FOR,
        );
        wallet
    }

    /// Read-only: the wallet address for a passkey, whether or not it exists yet.
    pub fn wallet_address(env: Env, credential_id: Bytes, public_key: BytesN<65>) -> Address {
        env.deployer()
            .with_current_contract(salt(&env, &credential_id, &public_key))
            .deployed_address()
    }

    /// Read-only: hash of the wallet code this factory deploys.
    pub fn wallet_wasm(env: Env) -> BytesN<32> {
        env.storage()
            .instance()
            .get(&DataKey::WalletWasm)
            .expect("set by the constructor")
    }
}

// sha256(credential_id || public_key). The key has a fixed length, so two different
// passkeys can never produce the same input.
fn salt(env: &Env, credential_id: &Bytes, public_key: &BytesN<65>) -> BytesN<32> {
    let mut input = credential_id.clone();
    input.extend_from_array(&public_key.to_array());
    env.crypto().sha256(&input).to_bytes()
}

#[cfg(test)]
mod test;
