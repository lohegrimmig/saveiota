/// <reference lib="webworker" />
/**
 * Runs the CPU-heavy vault crypto off the main thread so the UI stays responsive
 * (SLH-DSA-SHA2-128s signing takes several seconds on desktop and 10–30 s on phones).
 * Secret keys never leave the browser: they are only passed between this worker and the page.
 */
import { deriveHybridKeysFromMnemonic, dualSign, type HybridKeyMaterial } from '@cli/keys.js';
import { addGasWalletToProfile, createEncryptedVaultProfile, decryptVaultProfile } from '@cli/vault-keystore.js';

export type CryptoRequest =
  | { id: number; op: 'derive'; mnemonic: string }
  | { id: number; op: 'createProfile'; passphrase: string }
  | { id: number; op: 'unlockProfile'; blob: Uint8Array; passphrase: string }
  | { id: number; op: 'addGas'; blob: Uint8Array; passphrase: string }
  | { id: number; op: 'dualSign'; payload: Uint8Array; keys: HybridKeyMaterial };

export type CryptoResponse =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: string };

function run(req: CryptoRequest): unknown {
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

self.onmessage = (ev: MessageEvent<CryptoRequest>) => {
  const req = ev.data;
  let res: CryptoResponse;
  try {
    res = { id: req.id, ok: true, result: run(req) };
  } catch (e) {
    res = { id: req.id, ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(res);
};
