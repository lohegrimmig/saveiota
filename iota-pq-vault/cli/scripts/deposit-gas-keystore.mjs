import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cliRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

const addrRes = spawnSync('iota', ['client', 'active-address'], { encoding: 'utf8', shell: true });
const activeAddress = addrRes.stdout.trim();
const exportRes = spawnSync('iota', ['keytool', 'export', activeAddress, '--json'], {
  encoding: 'utf8',
  shell: true,
});
if (exportRes.status !== 0) process.exit(exportRes.status ?? 1);
const gasKey = JSON.parse(exportRes.stdout).exportedPrivateKey;

process.env.IOTA_GAS_PRIVATE_KEY = gasKey;
process.env.IOTA_PQ_VAULT_PACKAGE_ID =
  process.env.IOTA_PQ_VAULT_PACKAGE_ID ??
  '0x754fdf30eb96541af04943c4d4d5a90a4d6598b4d9a8de029e49c1b46a65bc06';
process.env.IOTA_PQ_VAULT_ID =
  process.env.IOTA_PQ_VAULT_ID ?? '0x0169c77441ca45524d0486eeb7a7ab6d4a9d0401851b29b18f029534c14a9b36';
process.env.DEPOSIT_IOTA = process.env.DEPOSIT_IOTA ?? process.argv[2] ?? '1';
process.env.IOTA_RPC_URL = process.env.IOTA_RPC_URL ?? 'https://api.testnet.iota.cafe:443';

const res = spawnSync('npx', ['tsx', 'src/deposit.ts'], {
  cwd: cliRoot,
  env: process.env,
  stdio: 'inherit',
  shell: true,
});
process.exit(res.status ?? 1);