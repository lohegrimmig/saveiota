/**
 * Build UI and capture step screenshots for docs (no bridge / no secrets).
 * Requires: npm run ui:build (run automatically), playwright + chromium.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cliRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(cliRoot, '..', 'docs', 'screenshots');
const port = process.env.UI_SCREENSHOT_PORT ?? '5199';
const baseUrl = `http://127.0.0.1:${port}`;

function run(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, shell: true, stdio: 'inherit' });
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exit ${code}`))));
  });
}

async function waitForHttp(url, ms = 60000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timeout waiting for ${url}`);
}

async function main() {
  mkdirSync(outDir, { recursive: true });

  const preview = spawn(
    'npx',
    ['vite', '--config', 'vite.config.ts', '--port', port, '--strictPort'],
    { cwd: cliRoot,
      shell: true,
      stdio: 'pipe',
      env: { ...process.env, VITE_SCREENSHOT_MODE: '1' },
    },
  );

  try {
    await waitForHttp(baseUrl);
    const { chromium } = await import('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
      deviceScaleFactor: 2,
    });
    page.on('pageerror', (err) => console.error('pageerror:', err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.error('console:', msg.text());
    });
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('button.step-tab[data-step="1"]', { timeout: 30000 });

    const shots = [
      ['ui-overview-step-01-keys-en.png', 1, 'en'],
      ['ui-step-02-network-en.png', 2, 'en'],
      ['ui-step-03-vault-en.png', 3, 'en'],
      ['ui-step-04-operate-en.png', 4, 'en'],
      ['ui-overview-step-01-keys-de.png', 1, 'de'],
    ];

    for (const [file, step, locale] of shots) {
      if (locale !== 'en') {
        await page.click(`button.lang-tab[data-locale="${locale}"]`);
        await page.waitForTimeout(350);
      } else {
        await page.click('button.lang-tab[data-locale="en"]');
        await page.waitForTimeout(200);
      }
      await page.click(`button.step-tab[data-step="${step}"]`);
      await page.waitForTimeout(400);
      await page.locator(`section.panel[data-panel="${step}"]`).waitFor({ state: 'visible' });
      await page.screenshot({
        path: join(outDir, file),
        fullPage: true,
      });
      console.error(`Wrote ${join(outDir, file)}`);
    }

    await browser.close();
  } finally {
    preview.kill();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});