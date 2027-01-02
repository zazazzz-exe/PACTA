import { createHash, createPublicKey } from 'node:crypto';
import {
  Address,
  BASE_FEE,
  Operation,
  StrKey,
  TransactionBuilder,
  hash,
  xdr,
  type Account,
  type Transaction,
} from '@stellar/stellar-sdk';
import { WALLET_FACTORY_FUNCTION, type RelayConfig } from './config.js';

// Passkey wallet creation (contracts/pacta-wallet-factory). A new passkey user has
// no Stellar account that could sign a transaction, so the relayer builds this one
// call itself, from nothing but the passkey's credential id and public key.

export interface NewPasskey {
  credentialId: Buffer;
  publicKey: Buffer; // 0x04 || x || y
}

const b64url = (v: unknown, min: number, max: number): Buffer | null => {
  if (typeof v !== 'string' || !/^[A-Za-z0-9_-]+$/.test(v)) return null;
  const b = Buffer.from(v, 'base64url');
  // Only the canonical spelling, so one passkey has exactly one form.
  return b.length >= min && b.length <= max && b.toString('base64url') === v ? b : null;
};

// The request body: { credentialId, publicKey }, both base64url. Lengths match the
// contract's own limits. The key must be a real point on P-256: the contract cannot
// check that, and a wallet with an unusable key would be lost forever.
export function parsePasskey(body: Record<string, unknown> | null): NewPasskey | null {
  if (!body || Object.keys(body).length !== 2) return null;
  const credentialId = b64url(body.credentialId, 16, 255);
  const publicKey = b64url(body.publicKey, 65, 65);
  if (!credentialId || !publicKey || publicKey[0] !== 0x04) return null;
  try {
    createPublicKey({
      format: 'jwk',
      key: {
        kty: 'EC',
        crv: 'P-256',
        x: publicKey.subarray(1, 33).toString('base64url'),
        y: publicKey.subarray(33).toString('base64url'),
      },
    });
  } catch {
    return null;
  }
  return { credentialId, publicKey };
}

// Where the factory puts this passkey's wallet: the standard contract address for
// (factory, salt) with salt = sha256(credentialId || publicKey).
export function walletAddress(factoryId: string, p: NewPasskey, passphrase: string): string {
  const salt = createHash('sha256').update(p.credentialId).update(p.publicKey).digest();
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(Buffer.from(passphrase)),
      contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
        new xdr.ContractIdPreimageFromAddress({ address: new Address(factoryId).toScAddress(), salt }),
      ),
    }),
  );
  return StrKey.encodeContract(hash(preimage.toXdr()));
}

export function buildCreateWallet(channel: Account, p: NewPasskey, cfg: RelayConfig): Transaction {
  return new TransactionBuilder(channel, { fee: BASE_FEE, networkPassphrase: cfg.passphrase })
    .addOperation(
      Operation.invokeContractFunction({
        contract: cfg.walletFactoryId,
        function: WALLET_FACTORY_FUNCTION,
        args: [xdr.ScVal.scvBytes(p.credentialId), xdr.ScVal.scvBytes(p.publicKey)],
      }),
    )
    .setTimeout(60)
    .build();
}

// A passkey wallet's call, around the authorization entry its passkey signed. The
// entry does not name the source account, so the same entry works from any channel.
export function buildPasskeyCall(channel: Account, func: xdr.HostFunction, entry: xdr.SorobanAuthorizationEntry, cfg: RelayConfig): Transaction {
  return new TransactionBuilder(channel, { fee: BASE_FEE, networkPassphrase: cfg.passphrase })
    .addOperation(Operation.invokeHostFunction({ func, auth: [entry] }))
    .setTimeout(60)
    .build();
}
