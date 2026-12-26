import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { WALLET_FACTORY_ID } from './config';

it('shows the same wallet factory the relayer calls', () => {
  const relay = readFileSync(fileURLToPath(new URL('../../../api/_lib/relay/config.ts', import.meta.url)), 'utf8');
  expect(relay).toContain(`TESTNET_WALLET_FACTORY = '${WALLET_FACTORY_ID}'`);
});
