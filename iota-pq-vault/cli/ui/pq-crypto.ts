/**
 * Promise API for the crypto Web Worker, with an inline fallback when workers are unavailable.
 * While a job runs, a busy overlay shows what is being computed and the elapsed time.
 */
import { deriveHybridKeysFromMnemonic, dualSign, type HybridKeyMaterial } from '@cli/keys.js';
import { addGasWalletToProfile, createEncryptedVaultProfile, decryptVaultProfile } from '@cli/vault-keystore.js';
import type { CryptoRequest, CryptoResponse } from './crypto-worker.js';
import { t } from './i18n.js';

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type Job = DistributiveOmit<CryptoRequest, 'id'>;
type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void };

let worker: Worker | null = null;
let workerFailed = false;
let nextId = 1;
const pending = new Map<number, Pending>();

function getWorker(): Worker | null {
  if (worker || workerFailed) return worker;
  try {
    worker = new Worker(new URL('./crypto-worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (ev: MessageEvent<CryptoResponse>) => {
      const p = pending.get(ev.data.id);
      if (!p) return;
      pending.delete(ev.data.id);
      if (ev.data.ok) p.resolve(ev.data.result);
      else p.reject(new Error(ev.data.error));
    };
    worker.onerror = (ev) => {
      ev.preventDefault();
      const err = new Error(ev.message || 'crypto worker failed');
      for (const p of pending.values()) p.reject(err);
      pending.clear();
      worker?.terminate();
      worker = null;
      workerFailed = true;
    };
  } catch {
    workerFailed = true;
    worker = null;
  }
  return worker;
}

function runInline(job: Job): unknown {
  const req = job as CryptoRequest;
  switch (req.op) {
    case 'derive':
      return deriveHybridKeysFromMnemonic(req.mnemonic);
    case 'createProfile':
      return createEncryptedVaultProfile(req.passphrase);
    case 'unlockProfile':
      return decryptVaultProfile(req.blob, req.passphrase);
    case 'addGas':
      return addGasWalletToProfile(req.blob, req.passphrase);
    case 'dualSign':
      return dualSign(req.payload, req.keys);
  }
}

// ── busy overlay ─────────────────────────────────────────────────────────────

let busyDepth = 0;
let busyTimer: ReturnType<typeof setInterval> | null = null;

function overlay(): HTMLElement {
  let el = document.getElementById('crypto-busy');
  if (!el) {
    el = document.createElement('div');
    el.id = 'crypto-busy';
    el.className = 'crypto-busy hidden';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    const card = document.createElement('div');
    card.className = 'crypto-busy-card';
    const spinner = document.createElement('div');
    spinner.className = 'crypto-busy-spinner';
    spinner.setAttribute('aria-hidden', 'true');
    const title = document.createElement('p');
    title.className = 'crypto-busy-title';
    const hint = document.createElement('p');
    hint.className = 'crypto-busy-hint';
    const time = document.createElement('p');
    time.className = 'crypto-busy-time';
    card.append(spinner, title, hint, time);
    el.append(card);
    document.body.append(el);
  }
  return el;
}

function showBusy(titleKey: string) {
  const el = overlay();
  busyDepth++;
  const started = performance.now();
  el.querySelector('.crypto-busy-title')!.textContent = t(titleKey);
  el.querySelector('.crypto-busy-hint')!.textContent = t('busy.hint');
  const time = el.querySelector('.crypto-busy-time')!;
  const tick = () => {
    time.textContent = t('busy.elapsed', { s: String(Math.floor((performance.now() - started) / 1000)) });
  };
  tick();
  if (busyTimer) clearInterval(busyTimer);
  busyTimer = setInterval(tick, 500);
  el.classList.remove('hidden');
}

function hideBusy() {
  busyDepth = Math.max(0, busyDepth - 1);
  if (busyDepth > 0) return;
  if (busyTimer) clearInterval(busyTimer);
  busyTimer = null;
  overlay().classList.add('hidden');
}

async function call<T>(job: Job, titleKey: string): Promise<T> {
  showBusy(titleKey);
  // Let the overlay paint before any synchronous fallback work starts.
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  try {
    const w = getWorker();
    if (!w) return runInline(job) as T;
    const id = nextId++;
    return await new Promise<T>((resolve, reject) => {
      pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
      w.postMessage({ ...job, id } as CryptoRequest);
    });
  } finally {
    hideBusy();
  }
}

// ── public API ───────────────────────────────────────────────────────────────

export function deriveHybridKeysAsync(mnemonic: string): Promise<HybridKeyMaterial> {
  return call({ op: 'derive', mnemonic }, 'busy.derive');
}

export function createEncryptedVaultProfileAsync(
  passphrase: string,
): Promise<{ blob: Uint8Array; keys: HybridKeyMaterial }> {
  return call({ op: 'createProfile', passphrase }, 'busy.createProfile');
}

export function decryptVaultProfileAsync(blob: Uint8Array, passphrase: string): Promise<HybridKeyMaterial> {
  return call({ op: 'unlockProfile', blob, passphrase }, 'busy.unlock');
}

export function addGasWalletAsync(
  blob: Uint8Array,
  passphrase: string,
): Promise<{ blob: Uint8Array; keys: HybridKeyMaterial }> {
  return call({ op: 'addGas', blob, passphrase }, 'busy.unlock');
}

export function dualSignAsync(
  payload: Uint8Array,
  keys: HybridKeyMaterial,
): Promise<{ ed25519Signature: Uint8Array; slhDsaSignature: Uint8Array }> {
  return call({ op: 'dualSign', payload, keys }, 'busy.sign');
}
