#!/usr/bin/env node
/**
 * Known-answer test for the vault's key handling: a dependency update must not change
 * how keys are derived from a mnemonic, how payloads are signed, or how `.pqvault` profiles
 * are decrypted. Otherwise existing vaults could no longer be controlled.
 *
 * Expected values were produced with the 0.3.0 dependencies (@scure/bip32 1.7, @scure/bip39 1.6,
 * @noble/post-quantum 0.6, @noble/ciphers 1.3). The mnemonic is the public BIP-39 test vector and
 * the profile below is encrypted with a test passphrase: neither protects any real funds.
 */
import { createHash } from 'node:crypto';
import { deriveHybridKeysFromMnemonic, dualSign } from './keys.js';
import { addGasWalletToProfile, decryptVaultProfile, encryptVaultProfile } from './vault-keystore.js';
import { verify as refVerify } from './slh-dsa-128s-ref.js';
import { base64ToBytes, bytesToBase64, bytesToHex } from './bytes.js';

const TEST_MNEMONIC =
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const TEST_PASSPHRASE = 'golden-passphrase-123';
const PAYLOAD = new TextEncoder().encode('saveiota golden payload v2');

const EXPECTED = {
  fingerprint: '5eb00bbd',
  ed25519PublicKey: 'e04b05c430b01fe95289853a5a4adab36912696c8d849c61c1db2dc497b53d5a',
  ed25519SecretKeySha256: '2cdb49b71256c0ada96f8346c2e7cc598fd351f2ea91f418214c74181aab8624',
  slhDsaPublicKey: 'c760f7bcd8661e8798dda0919b77736c1f1b48796e4a5362bce79708aba90b97',
  slhDsaSecretKeySha256: 'e8f13c2bcf8a6d61334ce8615bf8f5929f496a94e690c23249db3bb9eb47262a',
  ed25519SignatureSha256: 'b50bd71438bb628b45878b1cd6a3ad9851607fd33b1f8cf6e649d18ad1e2117f',
  slhDsaSignatureSha256: '7477501a263ac681ade21b9356aad33f9db70bd59819bb8f9f1d3c0fed7da1ef',
};

/** `.pqvault` profile of the test keys, encrypted with the 0.3.0 dependencies. */
const PROFILE_V1_BASE64 =
  'UFFWQVVMVDF+W/B5mBXrltkTkiKr2geRZxwgx8bcnG7MSA/dat1r6kT1NPe2A09LBYPL1yLjBDe45f8WWFu0uO/GsE1GUOnekcHFO2j9ayAO0yM5KRwkI85jFItDD5Fcvreta6Qra8ZQBhiIa1n5BXPh6SCDUXr2TPwEAYi+GN6Q/j9f0L+HmDjTIOlWIeTA2vCViAi5ip1xInkjjxjcdBNBUuCGt+cOGhng8vW9CV/cb4ToJzXh1d76u5O9VC21pn2+zDLSAWzj7nqEOdK/lso8bQRFTyZcWt+RxYtb6QvJOkVga7EpSsMSXhMXrq6odaPEuzZ+DNdvKD4GFuR1gVoTEZboCkjdvU5E1r8a+7kH/FEt+4hB';

const sha256 = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex');
let failed = false;
function check(name: string, actual: string, expected: string): void {
  if (actual !== expected) {
    console.error(`FAIL ${name}: expected ${expected}, got ${actual}`);
    failed = true;
  }
}

const keys = deriveHybridKeysFromMnemonic(TEST_MNEMONIC);
check('fingerprint', keys.mnemonicFingerprint, EXPECTED.fingerprint);
check('ed25519 public key', bytesToHex(keys.ed25519.publicKey), EXPECTED.ed25519PublicKey);
check('ed25519 secret key', sha256(keys.ed25519.secretKey), EXPECTED.ed25519SecretKeySha256);
check('SLH-DSA public key', bytesToHex(keys.slhDsaSha2128s.publicKey), EXPECTED.slhDsaPublicKey);
check('SLH-DSA secret key', sha256(keys.slhDsaSha2128s.secretKey), EXPECTED.slhDsaSecretKeySha256);

const sig = dualSign(PAYLOAD, keys);
check('ed25519 signature', sha256(sig.ed25519Signature), EXPECTED.ed25519SignatureSha256);
check('SLH-DSA signature', sha256(sig.slhDsaSignature), EXPECTED.slhDsaSignatureSha256);
check('SLH-DSA signature accepted by Move-aligned verifier',
  String(refVerify(keys.slhDsaSha2128s.publicKey, PAYLOAD, sig.slhDsaSignature)), 'true');

const old = decryptVaultProfile(base64ToBytes(PROFILE_V1_BASE64), TEST_PASSPHRASE);
check('old profile: ed25519 key', bytesToHex(old.ed25519.publicKey), EXPECTED.ed25519PublicKey);
check('old profile: SLH-DSA key', bytesToHex(old.slhDsaSha2128s.publicKey), EXPECTED.slhDsaPublicKey);

const fresh = encryptVaultProfile(TEST_PASSPHRASE, {
  version: 1,
  mnemonicFingerprint: keys.mnemonicFingerprint,
  ed25519Secret: bytesToBase64(keys.ed25519.secretKey),
  slhDsaSecret: bytesToBase64(keys.slhDsaSha2128s.secretKey),
});
const again = decryptVaultProfile(fresh, TEST_PASSPHRASE);
check('new profile round trip', bytesToHex(again.slhDsaSha2128s.publicKey), EXPECTED.slhDsaPublicKey);

const withGas = addGasWalletToProfile(fresh, TEST_PASSPHRASE);
check('add gas wallet: has gas secret', String(withGas.keys.gasSecret?.length), '32');
const reopened = decryptVaultProfile(withGas.blob, TEST_PASSPHRASE);
check('add gas wallet: round trip', bytesToHex(reopened.gasSecret!), bytesToHex(withGas.keys.gasSecret!));
check('add gas wallet: vault key unchanged', bytesToHex(reopened.ed25519.publicKey), EXPECTED.ed25519PublicKey);

if (failed) process.exit(1);
console.log('crypto-vectors: OK — key derivation, signatures and .pqvault profiles unchanged');
