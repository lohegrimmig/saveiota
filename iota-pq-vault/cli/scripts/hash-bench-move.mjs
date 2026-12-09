/**
 * Build / test / publish the standalone `move/hash_bench` package
 * (sha2_256 vs blake2b256 gas micro-benchmark — NOT the audited vault package).
 *
 *   npm run hash-bench:test      # iota move test --statistics (CLI-injected framework)
 *   npm run hash-bench:build
 *   npm run hash-bench:publish   # testnet, prints package ID for IOTA_HASH_BENCH_PACKAGE_ID
 *
 * Env: IOTA_CLI (default `iota`), GAS_BUDGET (default 200000000).
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'move', 'hash_bench');
const iotaBin = process.env.IOTA_CLI ?? 'iota';
const gasBudget = process.env.GAS_BUDGET ?? '200000000';
const [cmd = 'test', ...extra] = process.argv.slice(2);

function run(args, cwd, capture = false) {
  const res = spawnSync(iotaBin, args, {
    cwd,
    shell: true,
    encoding: 'utf8',
    stdio: capture ? ['inherit', 'pipe', 'inherit'] : 'inherit',
  });
  if (res.status !== 0) {
    if (capture && res.stdout) console.error(res.stdout);
    process.exit(res.status ?? 1);
  }
  return res;
}

if (cmd === 'test') {
  // Same approach as move-test.mjs: swap in the implicit-framework manifest for unit tests.
  const canonical = join(pkgRoot, 'Move.toml');
  const backup = join(pkgRoot, 'Move.toml.test-backup');
  if (!existsSync(backup)) copyFileSync(canonical, backup);
  writeFileSync(canonical, readFileSync(join(pkgRoot, 'Move.implicit.toml'), 'utf8'));
  let status = 1;
  try {
    const res = spawnSync(iotaBin, ['move', 'test', '--statistics', '-i', '1000000000', ...extra], {
      cwd: pkgRoot,
      stdio: 'inherit',
      shell: true,
    });
    status = res.status ?? 1;
  } finally {
    copyFileSync(backup, canonical);
    rmSync(backup, { force: true });
  }
  process.exit(status);
} else if (cmd === 'build') {
  run(['move', 'build', ...extra], pkgRoot);
} else if (cmd === 'publish') {
  const staging = join(tmpdir(), 'iota-pq-hash-bench-publish');
  rmSync(staging, { recursive: true, force: true });
  mkdirSync(staging, { recursive: true });
  for (const part of ['Move.toml', 'sources']) cpSync(join(pkgRoot, part), join(staging, part), { recursive: true });
  const res = run(['client', 'publish', '--gas-budget', gasBudget, '--json', ...extra], staging, true);
  const out = JSON.parse(res.stdout.slice(res.stdout.indexOf('{')));
  const pub = (out.objectChanges ?? []).find((c) => c.type === 'published');
  console.log(JSON.stringify({ digest: out.digest, packageId: pub?.packageId }, null, 2));
  if (pub?.packageId) console.error(`\nexport IOTA_HASH_BENCH_PACKAGE_ID=${pub.packageId}`);
} else {
  console.error(`Unknown command "${cmd}" (use test | build | publish)`);
  process.exit(2);
}
