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
process.env.IOTA_PQ_VAULT_ID = process.env.IOTA_PQ_VAULT_ID ?? '';
if (!process.env.IOTA_PQ_VAULT_ID) {
  console.error('Set IOTA_PQ_VAULT_ID to a V2 vault (with on-chain chain_id field).');
  process.exit(1);
}
process.env.RECIPIENT_ADDRESS =
  process.env.RECIPIENT_ADDRESS ?? addrRes.stdout.trim();
process.env.WITHDRAW_NANOS = process.env.WITHDRAW_NANOS ?? '1000000';
process.env.IOTA_RPC_URL = process.env.IOTA_RPC_URL ?? 'https://api.testnet.iota.cafe:443';

const res = spawnSync('npm', ['run', 'benchmark:withdraw-gas'], {
  cwd: cliRoot,
  stdio: 'inherit',
  shell: true,
  env: process.env,
});
process.exit(res.status ?? 1);