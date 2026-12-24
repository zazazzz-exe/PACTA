extern crate std;

use soroban_sdk::{
    testutils::{Deployer as _, Events as _},
    vec, Address, Bytes, BytesN, Env, Error, Event as _, IntoVal, Map,
    Symbol, Val, Vec,
};
use std::vec::Vec as StdVec;

use crate::{PactaWalletFactory, PactaWalletFactoryClient, WalletCreated};

#[allow(dead_code)]
#[path = "../../pacta-wallet/src/test_vectors.rs"]
mod test_vectors;

// The factory deploys the real wallet code, so these tests use the compiled Wasm.
fn wallet_wasm() -> StdVec<u8> {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../target/wasm32v1-none/release/pacta_wallet.wasm");
    std::fs::read(path).expect(
        "build the wallet first: cargo build --release --target wasm32v1-none -p pacta-wallet",
    )
}

fn setup() -> (Env, PactaWalletFactoryClient<'static>) {
    let env = Env::default();
    let hash = env
        .deployer()
        .upload_contract_wasm(Bytes::from_slice(&env, &wallet_wasm()));
    let id = env.register(PactaWalletFactory, (hash.clone(),));
    let factory = PactaWalletFactoryClient::new(&env, &id);
    assert_eq!(factory.wallet_wasm(), hash);
    (env, factory)
}

fn passkey(env: &Env, id: u8, key: u8) -> (Bytes, BytesN<65>) {
    let mut public_key = [key; 65];
    public_key[0] = 0x04;
    (Bytes::from_array(env, &[id; 32]), BytesN::from_array(env, &public_key))
}

#[test]
fn creates_the_wallet_at_the_predicted_address() {
    let (env, factory) = setup();
    let (id, key) = passkey(&env, 1, 1);
    let predicted = factory.wallet_address(&id, &key);
    assert!(!predicted.exists());

    let wallet = factory.create(&id, &key);
    let event = WalletCreated { wallet: wallet.clone(), credential_id: id.clone() };
    assert!(env.events().all().filter_by_contract(&factory.address) == std::vec![event.to_xdr(&env, &factory.address)]);
    assert_eq!(wallet, predicted);
    assert!(wallet.exists());

    // The passkey is the wallet's only signer.
    let signers: Vec<Map<Symbol, Val>> =
        env.invoke_contract(&wallet, &Symbol::new(&env, "signers"), vec![&env]);
    assert_eq!(signers.len(), 1);
    let signer = signers.get_unchecked(0);
    let get = |k: &str| signer.get_unchecked(Symbol::new(&env, k));
    assert_eq!(Bytes::from_val(&env, &get("credential_id")), id);
    assert_eq!(BytesN::<65>::from_val(&env, &get("public_key")), key);
}
use soroban_sdk::FromVal;

#[test]
fn creating_it_again_returns_the_same_wallet_and_changes_nothing() {
    let (env, factory) = setup();
    let (id, key) = passkey(&env, 1, 1);
    let wallet = factory.create(&id, &key);
    assert_eq!(factory.create(&id, &key), wallet);
    assert!(env.events().all().filter_by_contract(&factory.address).events().is_empty());
}

#[test]
fn each_passkey_gets_its_own_wallet() {
    let (env, factory) = setup();
    let (id, key) = passkey(&env, 1, 1);
    let (other_id, other_key) = passkey(&env, 2, 2);
    let wallet = factory.create(&id, &key);
    // Someone who only knows the credential id cannot take the owner's address.
    assert_ne!(factory.create(&id, &other_key), wallet);
    assert_ne!(factory.create(&other_id, &key), wallet);
    assert_eq!(factory.create(&id, &key), wallet);
}

#[test]
fn a_malformed_passkey_creates_nothing() {
    let (env, factory) = setup();
    let (id, key) = passkey(&env, 1, 1);
    let mut compressed = key.to_array();
    compressed[0] = 0x02;
    let compressed = BytesN::from_array(&env, &compressed);
    assert!(factory.try_create(&id, &compressed).is_err());
    assert!(factory.try_create(&Bytes::from_array(&env, &[1; 8]), &key).is_err());
    assert!(!factory.wallet_address(&id, &compressed).exists());
}

// The compiled wallet, created by the factory, accepts a genuine passkey assertion
// from the WebAuthn specification and refuses it for any other action.
#[test]
fn the_compiled_wallet_checks_passkeys() {
    let (env, factory) = setup();
    let hex = |s: &str| -> StdVec<u8> {
        (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap()).collect()
    };
    let v = test_vectors::VECTORS
        .iter()
        .find(|v| v.user_verified && v.credential_id.len() <= 510)
        .unwrap();
    let id = Bytes::from_slice(&env, &hex(v.credential_id));
    let key = BytesN::<65>::from_array(&env, &hex(v.public_key).try_into().unwrap());
    let wallet: Address = factory.create(&id, &key);

    let mut signature: Map<Symbol, Val> = Map::new(&env);
    let mut set = |k: &str, value: Val| signature.set(Symbol::new(&env, k), value);
    set("authenticator_data", Bytes::from_slice(&env, &hex(v.authenticator_data)).into_val(&env));
    set("client_data_json", Bytes::from_slice(&env, v.client_data_json.as_bytes()).into_val(&env));
    set("credential_id", id.into_val(&env));
    set("signature", BytesN::<64>::from_array(&env, &hex(v.signature).try_into().unwrap()).into_val(&env));

    let check = |payload: [u8; 32]| {
        env.try_invoke_contract_check_auth::<Error>(
            &wallet,
            &BytesN::from_array(&env, &payload),
            signature.into_val(&env),
            &Vec::new(&env),
        )
    };
    let challenge: [u8; 32] = hex(v.challenge).try_into().unwrap();
    assert_eq!(check(challenge), Ok(()));
    assert_eq!(check([0; 32]), Err(Ok(Error::from_contract_error(3)))); // WrongChallenge
}

// The wallet and factory code is shared by every wallet. Its rent is large, and the
// project pays it, never the person who happens to create or use a wallet.
#[test]
fn users_never_pay_rent_for_the_shared_code() {
    let (env, factory) = setup();
    let (id, key) = passkey(&env, 1, 1);
    let code_before = env.deployer().get_contract_code_ttl(&factory.address);
    let wallet = factory.create(&id, &key);
    assert_eq!(env.deployer().get_contract_code_ttl(&factory.address), code_before);
    assert!(env.deployer().get_contract_code_ttl(&wallet) < crate::RENEW_BELOW);
    // Their own small entries are renewed.
    assert_eq!(env.deployer().get_contract_instance_ttl(&factory.address), crate::LIVE_FOR);
    assert_eq!(env.deployer().get_contract_instance_ttl(&wallet), crate::LIVE_FOR);
}
