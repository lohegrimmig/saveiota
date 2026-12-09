import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'move');
const canonical = join(root, 'Move.toml');
const implicit = join(root, 'Move.implicit.toml');
const backup = join(root, 'Move.toml.publish-backup');

const args = process.argv.slice(2);
const gasIdx = args.indexOf('--gas');
const gas = gasIdx >= 0 ? args[gasIdx + 1] : '500000000';
const extra = args.filter((a, i) => i !== gasIdx && i !== gasIdx + 1);

const usePublishToml = args.includes('--publish-toml');
if (!usePublishToml) {
  if (!existsSync(backup)) copyFileSync(canonical, backup);
  writeFileSync(canonical, readFileSync(implicit, 'utf8'));
}

const testArgs = ['move', 'test', '-i', gas, '-t', '1', ...extra];
const res = spawnSync('iota', testArgs, { cwd: root, stdio: 'inherit', shell: true });

if (!usePublishToml && existsSync(backup)) {
  writeFileSync(canonical, readFileSync(backup, 'utf8'));
}

process.exit(res.status ?? 1);