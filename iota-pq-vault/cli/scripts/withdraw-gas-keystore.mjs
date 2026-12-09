import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cliRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const mnemonicPath = join(cliRoot, '.vault-mnemonic.local');

const addrRes = spawnSync('iota', ['client', 'active-address'], { encoding: 'utf8', shell: true });
const exportRes = spawnSync('iota', ['keytool', 'export', addrRes.stdout.trim(), '--json'], {
  encoding: 'utf8',
  shell: true,
});
if (exportRes.status !== 0) process.exit(exportRes.status ?? 1);

process.env.IOTA_GAS_PRIVATE_KEY = JSON.parse(exportRes.stdout).exportedPrivateKey;
process.env.IOTA_PQ_VAULT_MNEMONIC = readFileSync(mnemonicPath, 'utf8').trim();
process.env.IOTA_PQ_VAULT_PACKAGE_ID =
  process.env.IOTA_PQ_VAULT_PACKAGE_ID ??
  '0x754fdf30eb96541af04943c4d4d5a90a4d6598b4d9a8de029e49c1b46a65bc06';
process.env.IOTA_PQ_VAULT_ID =
  process.env.IOTA_PQ_VAULT_ID ?? '0x0169c77441ca45524d0486eeb7a7ab6d4a9d0401851b29b18f029534c14a9b36';
if (!process.env.RECIPIENT_ADDRESS && !process.argv[2]) {
  console.error('Usage: node scripts/withdraw-gas-keystore.mjs <RECIPIENT_ADDRESS> [WITHDRAW_IOTA]');
  process.exit(1);
}
process.env.RECIPIENT_ADDRESS = process.env.RECIPIENT_ADDRESS ?? process.argv[2];
process.env.WITHDRAW_IOTA = process.env.WITHDRAW_IOTA ?? process.argv[3] ?? '0.1';
process.env.IOTA_RPC_URL = process.env.IOTA_RPC_URL ?? 'https://api.testnet.iota.cafe:443';

const res = spawnSync('npx', ['tsx', 'src/withdraw.ts'], {
  cwd: cliRoot,
  env: process.env,
  stdio: 'inherit',
  shell: true,
});
process.exit(res.status ?? 1);