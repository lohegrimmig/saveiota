import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cliRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const unstake = process.argv.includes('--unstake');

const addrRes = spawnSync('iota', ['client', 'active-address'], { encoding: 'utf8', shell: true });
const exportRes = spawnSync('iota', ['keytool', 'export', addrRes.stdout.trim(), '--json'], {
  encoding: 'utf8',
  shell: true,
});
if (exportRes.status !== 0) process.exit(exportRes.status ?? 1);

process.env.IOTA_GAS_PRIVATE_KEY = JSON.parse(exportRes.stdout).exportedPrivateKey;
process.env.IOTA_PQ_VAULT_MNEMONIC = readFileSync(join(cliRoot, '.vault-mnemonic.local'), 'utf8').trim();
process.env.IOTA_PQ_VAULT_PACKAGE_ID =
  process.env.IOTA_PQ_VAULT_PACKAGE_ID ??
  '0x754fdf30eb96541af04943c4d4d5a90a4d6598b4d9a8de029e49c1b46a65bc06';
process.env.IOTA_PQ_VAULT_ID =
  process.env.IOTA_PQ_VAULT_ID ?? '0x0169c77441ca45524d0486eeb7a7ab6d4a9d0401851b29b18f029534c14a9b36';
process.env.IOTA_RPC_URL = process.env.IOTA_RPC_URL ?? 'https://api.testnet.iota.cafe:443';

if (unstake) {
  const idx = process.argv.indexOf('--unstake');
  process.env.STAKED_IOTA_ID = process.env.STAKED_IOTA_ID ?? process.argv[idx + 1];
  if (!process.env.STAKED_IOTA_ID?.startsWith('0x')) {
    console.error('Usage: node scripts/stake-gas-keystore.mjs --unstake <STAKED_IOTA_ID>');
    process.exit(1);
  }
} else {
  const posArgs = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  process.env.VALIDATOR_ADDRESS =
    process.env.VALIDATOR_ADDRESS ??
    posArgs[0] ??
    '0xa276b4c076fff55588255630e9ee35cf0d07e8d80c78991cfd58b43b687b4206';
  process.env.STAKE_IOTA = process.env.STAKE_IOTA ?? posArgs[1] ?? '1';
}

const args = unstake ? ['tsx', 'src/stake.ts', '--unstake'] : ['tsx', 'src/stake.ts'];
const res = spawnSync('npx', args, { cwd: cliRoot, env: process.env, stdio: 'inherit', shell: true });
process.exit(res.status ?? 1);