#!/usr/bin/env node
/**
 * Pre-publish checklist for V2 audit freeze (does not publish on-chain).
 */
import { execSync } from 'node:child_process';

const steps: { name: string; run: () => void | Promise<void> }[] = [
  {
    name: 'typecheck',
    run: () => {
      execSync('npm run typecheck', { stdio: 'inherit' });
    },
  },
  {
    name: 'move:test (core pq_vault)',
    run: () => {
      execSync('node scripts/move-test.mjs', { stdio: 'inherit' });
    },
  },
  {
    name: 'cross-verify',
    run: () => {
      execSync('npm run cross-verify', { stdio: 'inherit' });
    },
  },
  {
    name: 'check:toolchain',
    run: () => {
      try {
        execSync('npm run check:toolchain', { stdio: 'inherit' });
      } catch {
        console.error('(toolchain exit ≠ 0 is OK before epoch 752 — upgrade CLI for publish)');
      }
    },
  },
];

async function main() {
  console.log('V2 readiness — see docs/V2_MIGRATION.md for publish + new vault\n');
  for (const s of steps) {
    console.log(`\n=== ${s.name} ===`);
    await s.run();
  }
  console.log('\nDone. Next: iota move publish in move/, deploy-vault, benchmark:withdraw-gas');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});