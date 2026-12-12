import { ed25519 } from '@noble/curves/ed25519';
import { slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js';
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { scrypt } from '@noble/hashes/scrypt';
import { randomBytes } from '@noble/hashes/utils';
import { generateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { deriveHybridKeysFromMnemonic, type HybridKeyMaterial } from './keys.js';
import { base64ToBytes, bytesToBase64 } from './bytes.js';

const MAGIC = new TextEncoder().encode('PQVAULT1');
const SCRYPT_N = 2 ** 17;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 32;
const SALT_LEN = 16;
const NONCE_LEN = 24;

interface VaultKeystorePlainV1 {
  version: 1;
  mnemonicFingerprint: string;
  ed25519Secret: string;
  slhDsaSecret: string;
  /** Optional (added in 0.3.1): base64 Ed25519 seed of a separate gas wallet. Old profiles lack it. */
  gasSecret?: string;
}

function deriveKey(passphrase: string, salt: Uint8Array): Uint8Array {
  const pass = new TextEncoder().encode(passphrase.normalize('NFKC'));
  return scrypt(pass, salt, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, dkLen: KEY_LEN });
}

/** New random hybrid keys, encrypted as `.pqvault` (mnemonic never included). */
export function createEncryptedVaultProfile(passphrase: string): { blob: Uint8Array; keys: HybridKeyMaterial } {
  if (passphrase.length < 10) {
    throw new Error('Passphrase mindestens 10 Zeichen.');
  }
  const mnemonic = generateMnemonic(wordlist, 256);
  const keys = deriveHybridKeysFromMnemonic(mnemonic);
  const plain: VaultKeystorePlainV1 = {
    version: 1,
    mnemonicFingerprint: keys.mnemonicFingerprint,
    ed25519Secret: bytesToBase64(keys.ed25519.secretKey),
    slhDsaSecret: bytesToBase64(keys.slhDsaSha2128s.secretKey),
    gasSecret: bytesToBase64(randomBytes(32)),
  };
  const blob = encryptVaultProfile(passphrase, plain);
  return { blob, keys: { ...keys, gasSecret: base64ToBytes(plain.gasSecret!) } };
}

/** Re-encrypts an existing profile with a fresh gas wallet (no-op if it already has one). */
export function addGasWalletToProfile(
  blob: Uint8Array,
  passphrase: string,
): { blob: Uint8Array; keys: HybridKeyMaterial } {
  const keys = decryptVaultProfile(blob, passphrase);
  if (keys.gasSecret) return { blob, keys };
  const gasSecret = randomBytes(32);
  const plain: VaultKeystorePlainV1 = {
    version: 1,
    mnemonicFingerprint: keys.mnemonicFingerprint,
    ed25519Secret: bytesToBase64(keys.ed25519.secretKey),
    slhDsaSecret: bytesToBase64(keys.slhDsaSha2128s.secretKey),
    gasSecret: bytesToBase64(gasSecret),
  };
  return { blob: encryptVaultProfile(passphrase, plain), keys: { ...keys, gasSecret } };
}

export function encryptVaultProfile(passphrase: string, plain: VaultKeystorePlainV1): Uint8Array {
  const salt = randomBytes(SALT_LEN);
  const nonce = randomBytes(NONCE_LEN);
  const key = deriveKey(passphrase, salt);
  const aead = xchacha20poly1305(key, nonce);
  const ciphertext = aead.encrypt(new TextEncoder().encode(JSON.stringify(plain)));
  const out = new Uint8Array(MAGIC.length + salt.length + nonce.length + ciphertext.length);
  let o = 0;
  out.set(MAGIC, o);
  o += MAGIC.length;
  out.set(salt, o);
  o += salt.length;
  out.set(nonce, o);
  o += nonce.length;
  out.set(ciphertext, o);
  return out;
}

export function decryptVaultProfile(blob: Uint8Array, passphrase: string): HybridKeyMaterial {
  if (blob.length < MAGIC.length + SALT_LEN + NONCE_LEN + 16) {
    throw new Error('Ungültige Profil-Datei (zu kurz).');
  }
  const magic = blob.subarray(0, MAGIC.length);
  for (let i = 0; i < MAGIC.length; i++) {
    if (magic[i] !== MAGIC[i]) throw new Error('Keine PQVAULT-Datei.');
  }
  let o = MAGIC.length;
  const salt = blob.subarray(o, o + SALT_LEN);
  o += SALT_LEN;
  const nonce = blob.subarray(o, o + NONCE_LEN);
  o += NONCE_LEN;
  const ciphertext = blob.subarray(o);
  const key = deriveKey(passphrase, salt);
  const aead = xchacha20poly1305(key, nonce);
  let decoded: string;
  try {
    decoded = new TextDecoder().decode(aead.decrypt(ciphertext));
  } catch {
    throw new Error('Passphrase falsch oder Datei beschädigt.');
  }
  const plain = JSON.parse(decoded) as VaultKeystorePlainV1;
  if (plain.version !== 1) throw new Error('Unsupported profile version');
  const edSk = base64ToBytes(plain.ed25519Secret);
  const slhSk = base64ToBytes(plain.slhDsaSecret);
  const edPk = ed25519.getPublicKey(edSk);
  const slhPk = slh_dsa_sha2_128s.getPublicKey(slhSk);
  return {
    mnemonicFingerprint: plain.mnemonicFingerprint,
    ed25519: { publicKey: edPk, secretKey: edSk },
    slhDsaSha2128s: { publicKey: slhPk, secretKey: slhSk },
    ...(plain.gasSecret ? { gasSecret: base64ToBytes(plain.gasSecret) } : {}),
  };
}