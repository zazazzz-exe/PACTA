import { Account, Address, Operation, StrKey, TransactionBuilder, rpc, scValToNative, xdr } from '@stellar/stellar-sdk';
import { relayConfig } from './relay/config.js';

// Which passkeys belong to a PACTA passkey wallet, asked of the network.

// Simulations need a source account but never touch it.
const NO_ACCOUNT = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';

export interface WalletSigner {
  credentialId: Buffer;
  publicKey: Buffer; // 0x04 || x || y
}

// Null when the address is not a PACTA wallet. The code is checked because any other
// contract could answer signers() with whatever it likes.
export async function walletSigners(address: string): Promise<WalletSigner[] | null> {
  if (!StrKey.isValidContract(address)) return null; // wrong checksum
  const cfg = relayConfig();
  const server = new rpc.Server(cfg.rpcUrl);
  const key = xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: new Address(address).toScAddress(),
      key: xdr.ScVal.scvLedgerKeyContractInstance(),
      durability: xdr.ContractDataDurability.persistent,
    }),
  );
  const call = new TransactionBuilder(new Account(NO_ACCOUNT, '0'), { fee: '100', networkPassphrase: cfg.passphrase })
    .addOperation(Operation.invokeContractFunction({ contract: address, function: 'signers', args: [] }))
    .setTimeout(60)
    .build();
  const [found, sim] = await Promise.all([server.getLedgerEntries(key), server.simulateTransaction(call)]);

  const val = found.entries[0]?.val.type === 'contractData' ? found.entries[0].val.contractData.val : null;
  const exec = val?.type === 'scvContractInstance' ? val.instance.executable : null;
  if (exec?.type !== 'contractExecutableWasm') return null;
  if (Buffer.from(exec.wasmHash.value).toString('hex') !== cfg.walletWasmHash) return null;
  if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) throw new Error('wallet_signers_unavailable');
  return (scValToNative(sim.result.retval) as { credential_id: Uint8Array; public_key: Uint8Array }[]).map((s) => ({
    credentialId: Buffer.from(s.credential_id),
    publicKey: Buffer.from(s.public_key),
  }));
}
