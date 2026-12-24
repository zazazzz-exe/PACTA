#![no_std]
//! PACTA passkey wallet: a Soroban contract account controlled only by WebAuthn
//! passkeys (secp256r1).
//!
//! - Every action that needs this wallet's authorization goes through
//!   `__check_auth`, which accepts one passkey assertion over that exact action.
//! - The wallet holds 1 to 5 passkeys with equal rights. The last one can never be
//!   removed, so the wallet cannot be locked by mistake.
//! - There is no admin, no recovery key and no upgrade function: only the owner's
//!   passkeys can move funds or change signers.
//!
//! Replay protection, expiry and the binding to a network, contract, function and
//! arguments come from the Soroban host: they are all part of `signature_payload`.

use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contracterror, contractevent, contractimpl, contracttype,
    crypto::Hash,
    Bytes, BytesN, Env, Vec,
};

mod webauthn;

const DAY_IN_LEDGERS: u32 = 17_280;
/// The wallet's entry is renewed to 90 days whenever less than 60 days are left, so an
/// active wallet pays its own small rent about once a month.
const LIVE_FOR: u32 = 90 * DAY_IN_LEDGERS;
const RENEW_BELOW: u32 = 60 * DAY_IN_LEDGERS;

pub const MAX_SIGNERS: u32 = 5;
/// WebAuthn credential ids have at least 16 bytes. Passkeys use 16 to 64; the cap
/// bounds what every authorization has to read.
pub const MIN_CREDENTIAL_ID: u32 = 16;
pub const MAX_CREDENTIAL_ID: u32 = 255;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    /// The passkey is not (or no longer) a signer of this wallet.
    UnknownSigner = 1,
    /// `clientDataJSON` is not a passkey sign-in ("webauthn.get") or is too long.
    InvalidClientData = 2,
    /// The passkey signed something other than this action.
    WrongChallenge = 3,
    /// `authenticatorData` is too short or too long.
    InvalidAuthenticatorData = 4,
    /// The device did not check the user's fingerprint, face or PIN.
    UserNotVerified = 5,
    SignerExists = 6,
    TooManySigners = 7,
    /// The last passkey can never be removed.
    LastSigner = 8,
    InvalidCredentialId = 9,
    /// Not an uncompressed SEC-1 P-256 key (0x04, x, y).
    InvalidPublicKey = 10,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Signer {
    pub credential_id: Bytes,
    pub public_key: BytesN<65>,
}

/// What the browser returns from `navigator.credentials.get`, with the signature as
/// r || s. `s` must be in the lower half of the curve order: the host refuses the
/// other form, so clients normalize it.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PasskeySignature {
    pub authenticator_data: Bytes,
    pub client_data_json: Bytes,
    pub credential_id: Bytes,
    pub signature: BytesN<64>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SignerAdded {
    #[topic]
    pub credential_id: Bytes,
    pub public_key: BytesN<65>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SignerRemoved {
    #[topic]
    pub credential_id: Bytes,
}

#[contracttype]
enum DataKey {
    Signers,
}

#[contract]
pub struct PactaWallet;

#[contractimpl]
impl PactaWallet {
    /// Create the wallet with its first passkey.
    pub fn __constructor(
        env: Env,
        credential_id: Bytes,
        public_key: BytesN<65>,
    ) -> Result<(), Error> {
        add(&env, Vec::new(&env), credential_id, public_key)
    }

    /// Add another passkey, for a second device or a backup. Needs a current one.
    pub fn add_signer(
        env: Env,
        credential_id: Bytes,
        public_key: BytesN<65>,
    ) -> Result<(), Error> {
        env.current_contract_address().require_auth();
        add(&env, load(&env), credential_id, public_key)
    }

    /// Remove a passkey. Any current passkey may do it, including the one being
    /// removed, but the last one always stays.
    pub fn remove_signer(env: Env, credential_id: Bytes) -> Result<(), Error> {
        env.current_contract_address().require_auth();
        let mut signers = load(&env);
        let index = position(&signers, &credential_id).ok_or(Error::UnknownSigner)?;
        if signers.len() == 1 {
            return Err(Error::LastSigner);
        }
        signers.remove(index);
        save(&env, &signers);
        SignerRemoved { credential_id }.publish(&env);
        Ok(())
    }

    /// Read-only: the wallet's current passkeys, oldest first.
    pub fn signers(env: Env) -> Vec<Signer> {
        load(&env)
    }
}

#[contractimpl]
impl CustomAccountInterface for PactaWallet {
    type Signature = PasskeySignature;
    type Error = Error;

    #[allow(non_snake_case)]
    fn __check_auth(
        env: Env,
        signature_payload: Hash<32>,
        signature: PasskeySignature,
        _auth_contexts: Vec<Context>,
    ) -> Result<(), Error> {
        let signers = load(&env);
        let index = position(&signers, &signature.credential_id).ok_or(Error::UnknownSigner)?;
        let public_key = signers.get_unchecked(index).public_key;
        webauthn::verify(&env, &signature_payload, &public_key, &signature)?;
        renew(&env);
        Ok(())
    }
}

// Signers live in instance storage: they are needed by every authorization, stay
// small (MAX_SIGNERS), and can then never expire separately from the wallet.

fn load(env: &Env) -> Vec<Signer> {
    env.storage()
        .instance()
        .get(&DataKey::Signers)
        .unwrap_or_else(|| Vec::new(env))
}

fn save(env: &Env, signers: &Vec<Signer>) {
    env.storage().instance().set(&DataKey::Signers, signers);
    renew(env);
}

// Renews this wallet's own entry only. The code is shared by every wallet and its rent
// is large, so the project renews it (scripts/deploy-wallet.sh), not a user.
fn renew(env: &Env) {
    env.deployer().extend_ttl_for_contract_instance(
        env.current_contract_address(),
        RENEW_BELOW,
        LIVE_FOR,
    );
}

fn position(signers: &Vec<Signer>, credential_id: &Bytes) -> Option<u32> {
    signers
        .iter()
        .position(|s| s.credential_id == *credential_id)
        .map(|i| i as u32)
}

fn add(
    env: &Env,
    mut signers: Vec<Signer>,
    credential_id: Bytes,
    public_key: BytesN<65>,
) -> Result<(), Error> {
    if !(MIN_CREDENTIAL_ID..=MAX_CREDENTIAL_ID).contains(&credential_id.len()) {
        return Err(Error::InvalidCredentialId);
    }
    if public_key.get_unchecked(0) != 0x04 {
        return Err(Error::InvalidPublicKey);
    }
    // One entry per id and per key, so removing a passkey really removes it.
    if signers
        .iter()
        .any(|s| s.credential_id == credential_id || s.public_key == public_key)
    {
        return Err(Error::SignerExists);
    }
    if signers.len() >= MAX_SIGNERS {
        return Err(Error::TooManySigners);
    }
    signers.push_back(Signer {
        credential_id: credential_id.clone(),
        public_key: public_key.clone(),
    });
    save(env, &signers);
    SignerAdded {
        credential_id,
        public_key,
    }
    .publish(env);
    Ok(())
}

#[cfg(test)]
mod test;
