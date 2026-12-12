import { ed25519 } from '@noble/curves/ed25519';
import { slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js';
import { hmac } from '@noble/hashes/hmac';
import { sha512 } from '@noble/hashes/sha2';
import { mnemonicToSeedSync, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { HDKey } from '@scure/bip32';
import { bytesToHex } from './bytes.js';

/** IOTA Rebased Ed25519 path (coin type 4218). */
export const IOTA_ED25519_PATH = "m/44'/4218'/0'/0'/0'" as const;

export interface HybridKeyMaterial {
  mnemonicFingerprint: string;
  ed25519: { publicKey: Uint8Array; secretKey: Uint8Array };
  slhDsaSha2128s: { publicKey: Uint8Array; secretKey: Uint8Array };
  /** Optional 32-byte Ed25519 seed of the gas wallet stored inside the encrypted profile (separate from the vault key). */
  gasSecret?: Uint8Array;
}

export function deriveHybridKeysFromMnemonic(mnemonic: string): HybridKeyMaterial {
  const normalized = mnemonic.trim().replace(/\s+/g, ' ');
  if (!validateMnemonic(normalized, wordlist)) {
    throw new Error('Invalid BIP-39 mnemonic (expected 12/15/18/21/24 words, English wordlist).');
  }
  const seed = mnemonicToSeedSync(normalized);
  const root = HDKey.fromMasterSeed(seed);
  const child = root.derive(IOTA_ED25519_PATH);
  if (!child.privateKey) throw new Error('Ed25519 derivation failed');
  const edSk = child.privateKey;
  const edPk = ed25519.getPublicKey(edSk);

  const slhSeed = hmac(sha512, new TextEncoder().encode('iota-pq-vault-slh-dsa-v1'), seed).slice(0, 48);
  const slh = slh_dsa_sha2_128s.keygen(slhSeed);

  const fingerprint = bytesToHex(seed.slice(0, 4));
  return {
    mnemonicFingerprint: fingerprint,
    ed25519: { publicKey: edPk, secretKey: edSk },
    slhDsaSha2128s: { publicKey: slh.publicKey, secretKey: slh.secretKey },
  };
}

export function dualSign(
  payload: Uint8Array,
  keys: HybridKeyMaterial,
): { ed25519Signature: Uint8Array; slhDsaSignature: Uint8Array } {
  const ed25519Signature = ed25519.sign(payload, keys.ed25519.secretKey);
  const slhDsaSignature = slh_dsa_sha2_128s.sign(payload, keys.slhDsaSha2128s.secretKey, {
    extraEntropy: false,
  });
  return { ed25519Signature, slhDsaSignature };
}