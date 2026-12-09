/**
 * Deploy PQVault using hybrid keys from a vault mnemonic file and gas from IOTA CLI keystore.
 * Usage: node scripts/deploy-with-keystore.mjs <PACKAGE_ID>
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';

const pkgId = process.argv[2];
if (!pkgId) {
  console.error('Usage: node scripts/deploy-with-keystore.mjs <PACKAGE_ID>');
  process.exit(1);
}

const cliRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const mnemonicPath = join(cliRoot, '.vault-mnemonic.local');

let mnemonic;
if (existsSync(mnemonicPath)) {
  mnemonic = readFileSync(mnemonicPath, 'utf8').trim();
  console.error(`Using existing vault mnemonic from ${mnemonicPath}`);
} else {
  mnemonic = generateMnemonic(wordlist, 256);
  writeFileSync(mnemonicPath, mnemonic + '\n', { mode: 0o600 });
  console.error(`Wrote NEW vault mnemonic to ${mnemonicPath} — back it up offline for withdrawals.`);
}

const addrRes = spawnSync('iota', ['client', 'active-address'], { encoding: 'utf8', shell: true });
const activeAddress = addrRes.stdout.trim();
if (!activeAddress.startsWith('0x')) {
  console.error('No active IOTA CLI address');
  process.exit(1);
}
const exportRes = spawnSync('iota', ['keytool', 'export', activeAddress, '--json'], {
  encoding: 'utf8',
  shell: true,
});
if (exportRes.status !== 0) {
  console.error('Export gas key from keystore failed. Set IOTA_GAS_PRIVATE_KEY locally and re-run.');
  console.error(exportRes.stderr || exportRes.stdout);
  process.exit(1);
}
let gasKey;
try {
  gasKey = JSON.parse(exportRes.stdout).exportedPrivateKey;
} catch {
  gasKey = exportRes.stdout.trim().split(/\s+/).find((t) => t.startsWith('iotaprivkey'));
}
if (!gasKey?.startsWith('iotaprivkey')) {
  console.error('Could not parse iotaprivkey from keytool export output.');
  process.exit(1);
}

process.env.IOTA_PQ_VAULT_PACKAGE_ID = pkgId;
process.env.IOTA_PQ_VAULT_MNEMONIC = mnemonic;
process.env.IOTA_GAS_PRIVATE_KEY = gasKey;
process.env.IOTA_RPC_URL = process.env.IOTA_RPC_URL ?? 'https://api.testnet.iota.cafe:443';

const res = spawnSync('npx', ['tsx', 'src/deploy-vault.ts'], {
  cwd: cliRoot,
  env: process.env,
  stdio: 'inherit',
  shell: true,
});
process.exit(res.status ?? 1);