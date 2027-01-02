// Creates the fee relayer's channel accounts on testnet (docs/fee-relayer.md).
// Run once for each relayer secret. Safe to run again: it only adds missing ones.
//   node --env-file=.env scripts/setup-relay-channels.ts --check   show what exists
//   node --env-file=.env scripts/setup-relay-channels.ts           create the missing ones
import { Account, Keypair, rpc } from '@stellar/stellar-sdk';
import { buildChannelSetup, channelKeypairs } from '../api/_lib/relay/channels.ts';

const PASSPHRASE = 'Test SDF Network ; September 2015';
const HORIZON = 'https://horizon-testnet.stellar.org';
const server = new rpc.Server('https://soroban-testnet.stellar.org');

const secret = (process.env.RELAYER_SECRET_KEY ?? '').trim().replace(/^['"]+|['"]+$/g, '');
if (!secret) throw new Error('RELAYER_SECRET_KEY is not set');
const sponsor = Keypair.fromSecret(secret);
console.log(`sponsor ${sponsor.publicKey()}`);

const missing = [];
for (const c of channelKeypairs(sponsor)) {
  const res = await fetch(`${HORIZON}/accounts/${c.publicKey()}`);
  if (!res.ok && res.status !== 404) throw new Error(`horizon ${res.status}`);
  console.log(`channel ${c.publicKey()} ${res.ok ? 'exists' : 'missing'}`);
  if (res.status === 404) missing.push(c);
}
if (!missing.length || process.argv.includes('--check')) process.exit(0);

const a = await server.getAccount(sponsor.publicKey());
const sent = await server.sendTransaction(
  buildChannelSetup(new Account(a.accountId(), a.sequenceNumber()), sponsor, missing, PASSPHRASE),
);
const done = await server.pollTransaction(sent.hash, { attempts: 20 });
console.log(`${done.status} https://stellar.expert/explorer/testnet/tx/${sent.hash}`);
process.exit(done.status === 'SUCCESS' ? 0 : 1);
