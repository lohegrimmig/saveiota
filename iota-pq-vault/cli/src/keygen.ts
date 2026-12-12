#!/usr/bin/env node
/**
 * Local-only key derivation — mnemonic never leaves this process.
 */
import { generateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { deriveHybridKeysFromMnemonic, IOTA_ED25519_PATH } from './keys.js';

function toHex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('hex');
}

const args = process.argv.slice(2);
let mnemonic: string;
if (args[0] === '--generate') {
  mnemonic = generateMnemonic(wordlist, 256);
  console.log('New 24-word mnemonic (write it down offline; shown once):');
  console.log(mnemonic);
  console.log('');
} else if (args[0]) {
  mnemonic = args.join(' ');
} else {
  console.error('Usage: npm run keygen -- "<24-word mnemonic>" | npm run keygen -- --generate');
  process.exit(1);
}

const keys = deriveHybridKeysFromMnemonic(mnemonic);
console.log(JSON.stringify({
  scheme: 'ED25519_PLUS_SLH_DSA_SHA2_128S',
  ed25519Path: IOTA_ED25519_PATH,
  mnemonicFingerprint: keys.mnemonicFingerprint,
  ed25519PublicKey: toHex(keys.ed25519.publicKey),
  slhDsaSha2128sPublicKey: toHex(keys.slhDsaSha2128s.publicKey),
}, null, 2));