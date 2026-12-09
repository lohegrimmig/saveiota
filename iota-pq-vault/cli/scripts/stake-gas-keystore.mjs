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
  '0x0114ab53c95bc8b147b6fe5f756e85ff20febf08c47a92bd2616554c05017279';
process.env.IOTA_PQ_VAULT_ID =
  process.env.IOTA_PQ_VAULT_ID ??
  '0xabc10ba89c930a8f008b771e6e8ee4b4c3c890e600766450508181b061b8fbbe';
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