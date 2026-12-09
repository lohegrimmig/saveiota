/**
 * Testnet publish from a staging directory (avoids Windows EPERM on Move.lock in the repo).
 *
 * Prerequisites: IOTA CLI v1.38+ on PATH (or IOTA_CLI), testnet active, gRPC in client.yaml.
 *
 * Usage:
 *   cd cli && npm run move:publish:testnet
 *   GAS_BUDGET=600000000 IOTA_CLI="C:/IOTA/saviota-v138/iota.exe" npm run move:publish:testnet
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cliRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoMove = join(cliRoot, '..', 'move');

const defaultStaging =
  process.platform === 'win32'
    ? join('C:', 'IOTA', 'iota-pq-publish-tmp')
    : join(tmpdir(), 'iota-pq-publish-tmp');

const staging = process.env.IOTA_MOVE_PUBLISH_DIR ?? defaultStaging;
const iotaBin = process.env.IOTA_CLI ?? 'iota';
const gasBudget = process.env.GAS_BUDGET ?? '500000000';
const dryRunOnly = process.argv.includes('--build-only');

function run(args, cwd, json = false) {
  const res = spawnSync(iotaBin, args, {
    cwd,
    shell: true,
    encoding: json ? 'utf8' : 'inherit',
    stdio: json ? ['inherit', 'pipe', 'pipe'] : 'inherit',
  });
  if (res.status !== 0) {
    if (json) console.error(res.stderr || res.stdout);
    process.exit(res.status ?? 1);
  }
  return res;
}

function stagePackage() {
  rmSync(staging, { recursive: true, force: true });
  mkdirSync(staging, { recursive: true });
  for (const part of ['Move.toml', 'Move.lock', 'sources', 'tests']) {
    const src = join(repoMove, part);
    if (!existsSync(src)) continue;
    cpSync(src, join(staging, part), { recursive: true });
  }
  console.error(`Staged package at ${staging}`);
}

function syncLockBack() {
  const stagedLock = join(staging, 'Move.lock');
  if (!existsSync(stagedLock)) {
    console.error('No Move.lock in staging — skip sync');
    return;
  }
  copyFileSync(stagedLock, join(repoMove, 'Move.lock'));
  console.error(`Synced Move.lock → ${join(repoMove, 'Move.lock')}`);
}

function packageIdFromPublish(stdout) {
  const data = JSON.parse(stdout);
  const published = data.objectChanges?.find((c) => c.type === 'published');
  if (published?.packageId) return published.packageId;
  const upgrade = data.objectChanges?.find(
    (c) => c.type === 'published' || (c.type === 'mutated' && c.packageId),
  );
  return upgrade?.packageId ?? null;
}

stagePackage();

run(['move', 'build'], staging);

if (dryRunOnly) {
  console.error('Build-only (--build-only): not publishing.');
  syncLockBack();
  process.exit(0);
}

const pub = run(
  ['client', 'publish', '--gas-budget', gasBudget, '--skip-fetch-latest-git-deps', '--json'],
  staging,
  true,
);

syncLockBack();

const packageId = packageIdFromPublish(pub.stdout);
const digest = JSON.parse(pub.stdout).digest;
console.log(
  JSON.stringify(
    {
      ok: true,
      digest,
      packageId,
      staging,
      hint: 'Update vault-release-registry.ts and docs; commit move/Move.lock if changed.',
    },
    null,
    2,
  ),
);