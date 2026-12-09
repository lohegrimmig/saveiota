#!/usr/bin/env node
/**
 * Byte-exact cross-check: @noble/post-quantum SLH-DSA-SHA2-128s vs hand-rolled TS
 * reference (same call sequence as the on-chain Move verifier).
 */
import { slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js';
import { verify as refVerify } from './slh-dsa-128s-ref.js';

function assert(cond: boolean, msg: string): void {
  if (!cond) {
    console.error('FAIL:', msg);
    process.exit(1);
  }
}

const seed = new Uint8Array(48);
for (let i = 0; i < seed.length; i++) seed[i] = (i * 7 + 11) & 0xff;
const kp = slh_dsa_sha2_128s.keygen(seed);
const message = new TextEncoder().encode('FIPS-205 SLH-DSA-SHA2-128s cross-verify iota-pq-vault');
const signature = slh_dsa_sha2_128s.sign(message, kp.secretKey, { extraEntropy: false });

assert(kp.publicKey.length === 32, 'pk length 32');
assert(signature.length === 7856, 'sig length 7856');
assert(slh_dsa_sha2_128s.verify(signature, message, kp.publicKey), 'noble verify');
assert(refVerify(kp.publicKey, message, signature), 'ref verify matches noble');

// Tamper rejection
const tampered = signature.slice();
tampered[0] ^= 0x01;
assert(!refVerify(kp.publicKey, message, tampered), 'tampered sig rejected');

console.log('cross-verify: OK — noble signature accepted by Move-aligned TS reference verifier');