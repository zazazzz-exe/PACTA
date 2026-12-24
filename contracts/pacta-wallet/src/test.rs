extern crate std;

use p256::ecdsa::{signature::hazmat::PrehashSigner, Signature as P256Signature, SigningKey};
use sha2::{Digest, Sha256};
use soroban_sdk::{
    testutils::{storage::Instance as _, Address as _, Events as _, Ledger as _},
    token::{StellarAssetClient, TokenClient},
    vec, Address, Bytes, BytesN, Env, Event as _, IntoVal, InvokeError, TryFromVal, Val, Vec,
};
use std::{
    format,
    string::String,
    sync::atomic::{AtomicI64, Ordering},
    vec::Vec as StdVec,
};

use crate::{
    webauthn::base64url, Error, PactaWallet, PactaWalletClient, PasskeySignature, Signer,
    SignerAdded, SignerRemoved, LIVE_FOR, MAX_SIGNERS,
};

#[path = "test_vectors.rs"]
mod test_vectors;
use test_vectors::VECTORS;

// ---------------------------------------------------------------- a software passkey

const UP: u8 = 0x01;
const UV: u8 = 0x04;

struct Passkey {
    key: SigningKey,
    id: [u8; 32],
}

impl Passkey {
    fn new(seed: u8) -> Self {
        Passkey {
            key: SigningKey::from_slice(&[seed; 32]).unwrap(),
            id: Sha256::digest([seed]).into(),
        }
    }
    fn credential_id(&self, env: &Env) -> Bytes {
        Bytes::from_array(env, &self.id)
    }
    fn public_key(&self, env: &Env) -> BytesN<65> {
        let point = self.key.verifying_key().to_encoded_point(false);
        BytesN::from_array(env, point.as_bytes().try_into().unwrap())
    }
    fn signer(&self, env: &Env) -> Signer {
        Signer {
            credential_id: self.credential_id(env),
            public_key: self.public_key(env),
        }
    }
    fn sign(&self, env: &Env, payload: &[u8; 32]) -> PasskeySignature {
        self.sign_with(env, &client_data("webauthn.get", payload), &auth_data(UP | UV))
    }
    fn sign_with(&self, env: &Env, client_data: &[u8], auth_data: &[u8]) -> PasskeySignature {
        let mut signed = StdVec::from(auth_data);
        signed.extend_from_slice(&Sha256::digest(client_data));
        let sig: P256Signature = self.key.sign_prehash(&Sha256::digest(&signed)).unwrap();
        let sig = sig.normalize_s().unwrap_or(sig);
        PasskeySignature {
            authenticator_data: Bytes::from_slice(env, auth_data),
            client_data_json: Bytes::from_slice(env, client_data),
            credential_id: self.credential_id(env),
            signature: BytesN::from_array(env, &sig.to_bytes().into()),
        }
    }
}

fn client_data(kind: &str, payload: &[u8; 32]) -> StdVec<u8> {
    let challenge = String::from_utf8(base64url(payload).to_vec()).unwrap();
    format!("{{\"type\":\"{kind}\",\"challenge\":\"{challenge}\",\"origin\":\"https://getpacta.app\",\"crossOrigin\":false}}").into_bytes()
}

fn auth_data(flags: u8) -> StdVec<u8> {
    let mut d = StdVec::from(&Sha256::digest(b"getpacta.app")[..]);
    d.push(flags);
    d.extend_from_slice(&[0; 4]);
    d
}

// ---------------------------------------------------------------- helpers

fn setup(first: &Passkey) -> (Env, PactaWalletClient<'static>) {
    let env = Env::default();
    let id = env.register(PactaWallet, (first.credential_id(&env), first.public_key(&env)));
    let client = PactaWalletClient::new(&env, &id);
    (env, client)
}

type CheckResult = Result<(), Result<Error, InvokeError>>;

fn check(env: &Env, wallet: &Address, payload: &[u8; 32], sig: &PasskeySignature) -> CheckResult {
    env.try_invoke_contract_check_auth::<Error>(
        wallet,
        &BytesN::from_array(env, payload),
        sig.into_val(env),
        &Vec::new(env),
    )
}

const PAYLOAD: [u8; 32] = [7; 32];

/// Sign a call the way a client does on the network: the real authorization entry,
/// with the host's own payload. No mocked authorization.
fn authorize(env: &Env, wallet: &Address, by: &Passkey, contract: &Address, func: &str, args: Vec<Val>) {
    use soroban_sdk::xdr::*;
    let invocation = SorobanAuthorizedInvocation {
        function: SorobanAuthorizedFunction::ContractFn(InvokeContractArgs {
            contract_address: contract.clone().into(),
            function_name: func.try_into().unwrap(),
            args: args
                .iter()
                .map(|v| ScVal::try_from_val(env, &v).unwrap())
                .collect::<StdVec<_>>()
                .try_into()
                .unwrap(),
        }),
        sub_invocations: Default::default(),
    };
    static NONCE: AtomicI64 = AtomicI64::new(1);
    let nonce = NONCE.fetch_add(1, Ordering::Relaxed); // the host accepts each one once
    let signature_expiration_ledger = env.ledger().sequence() + 100;
    let preimage = HashIdPreimage::SorobanAuthorization(HashIdPreimageSorobanAuthorization {
        network_id: Hash(env.ledger().network_id().to_array()),
        nonce,
        signature_expiration_ledger,
        invocation: invocation.clone(),
    });
    let payload: [u8; 32] = Sha256::digest(preimage.to_xdr(Limits::none()).unwrap()).into();
    let signature: Val = by.sign(env, &payload).into_val(env);
    env.set_auths(&[SorobanAuthorizationEntry {
        credentials: SorobanCredentials::Address(SorobanAddressCredentials {
            address: wallet.clone().into(),
            nonce,
            signature_expiration_ledger,
            signature: ScVal::try_from_val(env, &signature).unwrap(),
        }),
        root_invocation: invocation,
    }]);
}

// ---------------------------------------------------------------- signatures

#[test]
fn a_valid_passkey_signature_passes() {
    let a = Passkey::new(1);
    let (env, w) = setup(&a);
    assert_eq!(check(&env, &w.address, &PAYLOAD, &a.sign(&env, &PAYLOAD)), Ok(()));
}

#[test]
fn official_webauthn_vectors() {
    let hex = |s: &str| -> StdVec<u8> {
        (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap()).collect()
    };
    let (mut accepted, mut unverified, mut too_long) = (0, 0, 0);
    for v in VECTORS {
        let env = Env::default();
        let id = Bytes::from_slice(&env, &hex(v.credential_id));
        let public_key: BytesN<65> = BytesN::from_array(&env, &hex(v.public_key).try_into().unwrap());
        // The specification's 1023-byte credential id is over the wallet's cap.
        if id.len() > crate::MAX_CREDENTIAL_ID {
            let (env, w) = setup(&Passkey::new(1));
            env.mock_all_auths();
            let id = Bytes::from_slice(&env, &hex(v.credential_id));
            let key = BytesN::from_array(&env, &hex(v.public_key).try_into().unwrap());
            assert_eq!(w.try_add_signer(&id, &key), Err(Ok(Error::InvalidCredentialId)));
            too_long += 1;
            continue;
        }
        let wallet = env.register(PactaWallet, (id.clone(), public_key));
        let sig = PasskeySignature {
            authenticator_data: Bytes::from_slice(&env, &hex(v.authenticator_data)),
            client_data_json: Bytes::from_slice(&env, v.client_data_json.as_bytes()),
            credential_id: id,
            signature: BytesN::from_array(&env, &hex(v.signature).try_into().unwrap()),
        };
        let payload: [u8; 32] = hex(v.challenge).try_into().unwrap();
        let got = check(&env, &wallet, &payload, &sig);
        if v.user_verified {
            assert_eq!(got, Ok(()), "{}", v.name);
            accepted += 1;
        } else {
            assert_eq!(got, Err(Ok(Error::UserNotVerified)), "{}", v.name);
            unverified += 1;
        }
    }
    assert_eq!((accepted, unverified, too_long), (4, 5, 1));
}

#[test]
fn a_wrong_signature_fails() {
    let (a, other) = (Passkey::new(1), Passkey::new(2));
    let (env, w) = setup(&a);
    // Another key, presented as the owner's passkey.
    let mut forged = other.sign(&env, &PAYLOAD);
    forged.credential_id = a.credential_id(&env);
    assert!(matches!(check(&env, &w.address, &PAYLOAD, &forged), Err(Err(_))));
    // One changed bit in a genuine signature.
    let mut bytes = a.sign(&env, &PAYLOAD).signature.to_array();
    bytes[10] ^= 1;
    let mut changed = a.sign(&env, &PAYLOAD);
    changed.signature = BytesN::from_array(&env, &bytes);
    assert!(matches!(check(&env, &w.address, &PAYLOAD, &changed), Err(Err(_))));
}

#[test]
fn signed_data_cannot_be_changed_afterwards() {
    let a = Passkey::new(1);
    let (env, w) = setup(&a);
    // Verification claimed after signing: the flag is covered by the signature.
    let mut sig = a.sign_with(&env, &client_data("webauthn.get", &PAYLOAD), &auth_data(UP));
    sig.authenticator_data = Bytes::from_slice(&env, &auth_data(UP | UV));
    assert!(matches!(check(&env, &w.address, &PAYLOAD, &sig), Err(Err(_))));
    // Challenge swapped after signing something else.
    let mut sig = a.sign(&env, &[8; 32]);
    sig.client_data_json = Bytes::from_slice(&env, &client_data("webauthn.get", &PAYLOAD));
    assert!(matches!(check(&env, &w.address, &PAYLOAD, &sig), Err(Err(_))));
}

#[test]
fn a_high_s_signature_is_refused() {
    let a = Passkey::new(1);
    let (env, w) = setup(&a);
    let mut sig = a.sign(&env, &PAYLOAD);
    let low = P256Signature::from_slice(&sig.signature.to_array()).unwrap();
    let high = P256Signature::from_scalars(low.r().to_bytes(), (-*low.s()).to_bytes()).unwrap();
    sig.signature = BytesN::from_array(&env, &high.to_bytes().into());
    assert!(matches!(check(&env, &w.address, &PAYLOAD, &sig), Err(Err(_))));
}

#[test]
fn a_wrong_challenge_fails() {
    let a = Passkey::new(1);
    let (env, w) = setup(&a);
    let other_action = a.sign(&env, &[8; 32]);
    assert_eq!(check(&env, &w.address, &PAYLOAD, &other_action), Err(Ok(Error::WrongChallenge)));
}

#[test]
fn only_a_passkey_sign_in_is_accepted() {
    let a = Passkey::new(1);
    let (env, w) = setup(&a);
    let flags = auth_data(UP | UV);
    let genuine = client_data("webauthn.get", &PAYLOAD);
    let try_client = |c: &[u8]| check(&env, &w.address, &PAYLOAD, &a.sign_with(&env, c, &flags));

    // A registration response is not an approval.
    assert_eq!(try_client(&client_data("webauthn.create", &PAYLOAD)), Err(Ok(Error::InvalidClientData)));
    // Empty, cut off, reordered or padded data.
    assert_eq!(try_client(b""), Err(Ok(Error::InvalidClientData)));
    assert_eq!(try_client(&genuine[..79]), Err(Ok(Error::InvalidClientData)));
    let mut spaced = StdVec::from(&b" "[..]);
    spaced.extend_from_slice(&genuine);
    assert_eq!(try_client(&spaced), Err(Ok(Error::InvalidClientData)));
    // A challenge that only starts with the right value.
    let mut longer = genuine.clone();
    longer.insert(79, b'A');
    assert_eq!(try_client(&longer), Err(Ok(Error::WrongChallenge)));
    // Oversized data.
    let mut huge = genuine.clone();
    huge.resize(1025, b' ');
    assert_eq!(try_client(&huge), Err(Ok(Error::InvalidClientData)));
}

#[test]
fn the_device_must_verify_the_user() {
    let a = Passkey::new(1);
    let (env, w) = setup(&a);
    let client = client_data("webauthn.get", &PAYLOAD);
    for flags in [0, UP, UV] {
        let sig = a.sign_with(&env, &client, &auth_data(flags));
        assert_eq!(check(&env, &w.address, &PAYLOAD, &sig), Err(Ok(Error::UserNotVerified)));
    }
    for bad in [&auth_data(UP | UV)[..36], &[0xff; 1025][..]] {
        let sig = a.sign_with(&env, &client, bad);
        assert_eq!(check(&env, &w.address, &PAYLOAD, &sig), Err(Ok(Error::InvalidAuthenticatorData)));
    }
}

#[test]
fn an_unknown_passkey_fails() {
    let (env, w) = setup(&Passkey::new(1));
    let sig = Passkey::new(2).sign(&env, &PAYLOAD);
    assert_eq!(check(&env, &w.address, &PAYLOAD, &sig), Err(Ok(Error::UnknownSigner)));
}

// ---------------------------------------------------------------- signers

#[test]
fn a_second_passkey_can_sign_and_a_removed_one_cannot() {
    let (a, b) = (Passkey::new(1), Passkey::new(2));
    let (env, w) = setup(&a);
    let (b_id, b_key) = (b.credential_id(&env), b.public_key(&env));

    // Every step is authorized with a real signature over the host's payload.
    let args = vec![&env, b_id.into_val(&env), b_key.into_val(&env)];
    authorize(&env, &w.address, &a, &w.address, "add_signer", args);
    w.add_signer(&b_id, &b_key);
    assert_eq!(check(&env, &w.address, &PAYLOAD, &b.sign(&env, &PAYLOAD)), Ok(()));

    // The second passkey removes the first.
    let a_id = a.credential_id(&env);
    authorize(&env, &w.address, &b, &w.address, "remove_signer", vec![&env, a_id.into_val(&env)]);
    w.remove_signer(&a_id);
    assert_eq!(
        check(&env, &w.address, &PAYLOAD, &a.sign(&env, &PAYLOAD)),
        Err(Ok(Error::UnknownSigner))
    );
    assert_eq!(check(&env, &w.address, &PAYLOAD, &b.sign(&env, &PAYLOAD)), Ok(()));
}

#[test]
fn signer_changes_need_a_current_passkey() {
    let (a, b) = (Passkey::new(1), Passkey::new(2));
    let (env, w) = setup(&a);
    let (b_id, b_key) = (b.credential_id(&env), b.public_key(&env));
    // No authorization at all.
    assert!(w.try_add_signer(&b_id, &b_key).is_err());
    assert!(w.try_remove_signer(&a.credential_id(&env)).is_err());
    // A stranger authorizing their own passkey.
    let args = vec![&env, b_id.into_val(&env), b_key.into_val(&env)];
    authorize(&env, &w.address, &b, &w.address, "add_signer", args);
    assert!(w.try_add_signer(&b_id, &b_key).is_err());
    // The owner's approval of one key does not cover another.
    let c = Passkey::new(3);
    let args = vec![&env, c.credential_id(&env).into_val(&env), c.public_key(&env).into_val(&env)];
    authorize(&env, &w.address, &a, &w.address, "add_signer", args);
    assert!(w.try_add_signer(&b_id, &b_key).is_err());
    assert_eq!(w.signers(), vec![&env, a.signer(&env)]);
}

#[test]
fn the_last_passkey_cannot_be_removed() {
    let (a, b) = (Passkey::new(1), Passkey::new(2));
    let (env, w) = setup(&a);
    env.mock_all_auths();
    assert_eq!(w.try_remove_signer(&a.credential_id(&env)), Err(Ok(Error::LastSigner)));
    w.add_signer(&b.credential_id(&env), &b.public_key(&env));
    w.remove_signer(&a.credential_id(&env));
    assert_eq!(w.try_remove_signer(&b.credential_id(&env)), Err(Ok(Error::LastSigner)));
    assert_eq!(w.signers(), vec![&env, b.signer(&env)]);
}

#[test]
fn the_signer_list_matches_after_adds_and_removes() {
    let keys: StdVec<Passkey> = (1..=6).map(Passkey::new).collect();
    let (env, w) = setup(&keys[0]);
    env.mock_all_auths();
    assert_eq!(w.signers(), vec![&env, keys[0].signer(&env)]);
    for k in &keys[1..5] {
        w.add_signer(&k.credential_id(&env), &k.public_key(&env));
    }
    assert_eq!(w.signers().len(), MAX_SIGNERS);
    assert_eq!(
        w.try_add_signer(&keys[5].credential_id(&env), &keys[5].public_key(&env)),
        Err(Ok(Error::TooManySigners))
    );
    w.remove_signer(&keys[2].credential_id(&env));
    w.remove_signer(&keys[0].credential_id(&env));
    w.add_signer(&keys[5].credential_id(&env), &keys[5].public_key(&env));
    let expected = [1, 3, 4, 5].map(|i: usize| keys[i].signer(&env));
    assert_eq!(w.signers(), Vec::from_array(&env, expected));
    assert_eq!(w.try_remove_signer(&keys[0].credential_id(&env)), Err(Ok(Error::UnknownSigner)));
}

#[test]
fn duplicates_and_malformed_signers_are_refused() {
    let (a, b) = (Passkey::new(1), Passkey::new(2));
    let (env, w) = setup(&a);
    env.mock_all_auths();
    let (a_id, a_key) = (a.credential_id(&env), a.public_key(&env));
    let (b_id, b_key) = (b.credential_id(&env), b.public_key(&env));
    // The same id with another key would replace the owner's passkey; the same key
    // under another id would survive its own removal.
    assert_eq!(w.try_add_signer(&a_id, &b_key), Err(Ok(Error::SignerExists)));
    assert_eq!(w.try_add_signer(&b_id, &a_key), Err(Ok(Error::SignerExists)));
    for len in [0usize, 15, 256] {
        let id = Bytes::from_slice(&env, &StdVec::from_iter(std::iter::repeat(9).take(len)));
        assert_eq!(w.try_add_signer(&id, &b_key), Err(Ok(Error::InvalidCredentialId)));
    }
    let mut compressed = b_key.to_array();
    compressed[0] = 0x02;
    let bad = BytesN::from_array(&env, &compressed);
    assert_eq!(w.try_add_signer(&b_id, &bad), Err(Ok(Error::InvalidPublicKey)));
    assert_eq!(w.signers().len(), 1);
}

#[test]
fn adds_and_removes_emit_events() {
    let (a, b) = (Passkey::new(1), Passkey::new(2));
    let (env, w) = setup(&a);
    env.mock_all_auths();
    let added = SignerAdded { credential_id: b.credential_id(&env), public_key: b.public_key(&env) };
    w.add_signer(&added.credential_id, &added.public_key);
    assert_eq!(env.events().all(), std::vec![added.to_xdr(&env, &w.address)]);
    let removed = SignerRemoved { credential_id: a.credential_id(&env) };
    w.remove_signer(&removed.credential_id);
    assert_eq!(env.events().all(), std::vec![removed.to_xdr(&env, &w.address)]);
}

// ---------------------------------------------------------------- as an account

#[test]
fn the_wallet_can_hold_and_send_a_token() {
    let a = Passkey::new(1);
    let (env, w) = setup(&a);
    let to = Address::generate(&env);
    let token = env.register_stellar_asset_contract_v2(Address::generate(&env)).address();
    env.mock_all_auths();
    StellarAssetClient::new(&env, &token).mint(&w.address, &100);

    let args = vec![&env, w.address.into_val(&env), to.into_val(&env), 40i128.into_val(&env)];
    authorize(&env, &w.address, &a, &token, "transfer", args);
    let t = TokenClient::new(&env, &token);
    // The approval covers 40 exactly, and only once.
    assert!(t.try_transfer(&w.address, &to, &41).is_err());
    t.transfer(&w.address, &to, &40);
    assert_eq!((t.balance(&w.address), t.balance(&to)), (60, 40));
    assert!(t.try_transfer(&w.address, &to, &40).is_err());
}

#[test]
fn using_the_wallet_keeps_it_alive() {
    let a = Passkey::new(1);
    let (env, w) = setup(&a);
    let ttl = || env.as_contract(&w.address, || env.storage().instance().get_ttl());
    assert_eq!(ttl(), LIVE_FOR);
    env.ledger().with_mut(|l| l.sequence_number += LIVE_FOR / 2);
    assert_eq!(ttl(), LIVE_FOR - LIVE_FOR / 2);
    assert_eq!(check(&env, &w.address, &PAYLOAD, &a.sign(&env, &PAYLOAD)), Ok(()));
    assert_eq!(ttl(), LIVE_FOR);
}

#[test]
fn base64url_matches_the_standard() {
    assert_eq!(&base64url(&[0; 32]), b"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
    assert_eq!(&base64url(&[0xff; 32]), b"__________________________________________8");
}
