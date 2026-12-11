import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

// Default: CLI-injected framework (matches local `iota move test` VM). IOTA CLI 1.23.x cannot
// run unit tests against the pinned `testnet` git framework (tx_context native skew).
// Use `--publish-toml` only with an `iota` CLI built from `rev = testnet` / v1.38+.
const usePublishToml = args.includes('--publish-toml');
if (!usePublishToml) {
  // A leftover backup means an earlier run crashed before restoring: restore it first so we
  // never mistake the implicit manifest for the canonical one. Otherwise take a fresh backup,
  // so edits to Move.toml since the last run are not reverted.
  if (existsSync(backup)) {
    copyFileSync(backup, canonical);
  } else {
    copyFileSync(canonical, backup);
  }
  writeFileSync(canonical, readFileSync(implicit, 'utf8'));
}

const testArgs = ['move', 'test', '-i', gas, '-t', '1', ...extra];
const res = spawnSync('iota', testArgs, { cwd: root, stdio: 'inherit', shell: true });

if (!usePublishToml && existsSync(backup)) {
  writeFileSync(canonical, readFileSync(backup, 'utf8'));
  rmSync(backup);
}

process.exit(res.status ?? 1);