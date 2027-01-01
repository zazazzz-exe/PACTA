import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { WALLET_FACTORY_ID, WALLET_WASM_HASH } from './config';

it('uses the same wallet factory and wallet code as the relayer', () => {
  const relay = readFileSync(fileURLToPath(new URL('../../../api/_lib/relay/config.ts', import.meta.url)), 'utf8');
  expect(relay).toContain(`TESTNET_WALLET_FACTORY = '${WALLET_FACTORY_ID}'`);
  expect(relay).toContain(`TESTNET_WALLET_WASM = '${WALLET_WASM_HASH}'`);
});
