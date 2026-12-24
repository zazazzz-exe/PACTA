//! WebAuthn assertion check (W3C Web Authentication, section 7.2), limited to what a
//! wallet needs.
//!
//! Left out on purpose: the origin and RP ID (the browser and the device already
//! bind a passkey to its site), the signature counter (synced passkeys keep it at 0,
//! and the host prevents replays) and extensions.
//!
//! The set of checks follows OpenZeppelin's Stellar WebAuthn verifier (MIT). It
//! parses the JSON; this compares the fixed start of `clientDataJSON` instead,
//! which the WebAuthn specification guarantees (section 5.8.1.1) and which needs no
//! JSON parser.

use soroban_sdk::{crypto::Hash, Bytes, BytesN, Env};

use crate::{Error, PasskeySignature};

const CLIENT_DATA_START: &[u8] = b"{\"type\":\"webauthn.get\",\"challenge\":\"";
/// Unpadded base64url length of 32 bytes.
const CHALLENGE_LEN: usize = 43;
const MAX_CLIENT_DATA: u32 = 1024;
/// RP ID hash (32), flags (1), signature counter (4).
const MIN_AUTH_DATA: u32 = 37;
const MAX_AUTH_DATA: u32 = 1024;
const FLAGS_INDEX: u32 = 32;
const USER_PRESENT: u8 = 0x01;
const USER_VERIFIED: u8 = 0x04;

/// Err when the assertion is not a verified passkey sign-in over `payload`. Traps
/// when the P-256 signature itself is wrong.
pub fn verify(
    env: &Env,
    payload: &Hash<32>,
    public_key: &BytesN<65>,
    sig: &PasskeySignature,
) -> Result<(), Error> {
    check_client_data(env, &sig.client_data_json, &payload.to_array())?;

    let auth_data = &sig.authenticator_data;
    if !(MIN_AUTH_DATA..=MAX_AUTH_DATA).contains(&auth_data.len()) {
        return Err(Error::InvalidAuthenticatorData);
    }
    let required = USER_PRESENT | USER_VERIFIED;
    if auth_data.get_unchecked(FLAGS_INDEX) & required != required {
        return Err(Error::UserNotVerified);
    }

    // The passkey signs sha256(authenticatorData || sha256(clientDataJSON)).
    let mut signed = auth_data.clone();
    signed.extend_from_array(&env.crypto().sha256(&sig.client_data_json).to_array());
    let digest = env.crypto().sha256(&signed);
    env.crypto()
        .secp256r1_verify(public_key, &digest, &sig.signature);
    Ok(())
}

// clientDataJSON must read exactly: {"type":"webauthn.get","challenge":"<payload>"...
fn check_client_data(env: &Env, client_data: &Bytes, payload: &[u8; 32]) -> Result<(), Error> {
    let start = CLIENT_DATA_START.len() as u32;
    let end = start + CHALLENGE_LEN as u32;
    // `end` is the index of the closing quote, so it must exist.
    if client_data.len() <= end || client_data.len() > MAX_CLIENT_DATA {
        return Err(Error::InvalidClientData);
    }
    if client_data.slice(..start) != Bytes::from_slice(env, CLIENT_DATA_START) {
        return Err(Error::InvalidClientData);
    }
    let challenge = Bytes::from_array(env, &base64url(payload));
    if client_data.slice(start..end) != challenge || client_data.get_unchecked(end) != b'"' {
        return Err(Error::WrongChallenge);
    }
    Ok(())
}

/// base64url without padding (RFC 4648, section 5) of a 32-byte value.
pub(crate) fn base64url(input: &[u8; 32]) -> [u8; CHALLENGE_LEN] {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let mut out = [0u8; CHALLENGE_LEN];
    for (i, char) in out.iter_mut().enumerate() {
        // Character i holds bits i*6 .. i*6+6 of the input.
        let bit = i * 6;
        let high = input[bit / 8] as u16;
        let low = *input.get(bit / 8 + 1).unwrap_or(&0) as u16;
        let six = ((high << 8 | low) >> (10 - bit % 8)) & 0x3f;
        *char = ALPHABET[six as usize];
    }
    out
}
