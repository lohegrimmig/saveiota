/**
 * Generates Move #[test_only] vectors for pq_vault hybrid auth tests.
 * Run: npx tsx cli/scripts/gen-vault-test-vectors.ts > move/tests/vault_test_vectors.move
 */
import { ed25519 } from '@noble/curves/ed25519';
import { slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js';
import { hmac } from '@noble/hashes/hmac';
import { sha512 } from '@noble/hashes/sha2';
import { mnemonicToSeedSync } from '@scure/bip39';
import { HDKey } from '@scure/bip32';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const MNEMONIC =
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';

function slip10Ed25519(seed: Uint8Array): Uint8Array {
  const root = HDKey.fromMasterSeed(seed);
  const child = root.derive("m/44'/4218'/0'/0'/0'");
  if (!child.privateKey) throw new Error('no ed25519 private key');
  return child.privateKey;
}

function slhKeypairFromSeed(seed: Uint8Array) {
  const skSeed = hmac(sha512, new TextEncoder().encode('iota-pq-vault-slh-dsa-v1'), seed).slice(0, 48);
  return slh_dsa_sha2_128s.keygen(skSeed);
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function buildWithdrawPayload(
  vaultId: Uint8Array,
  recipient: Uint8Array,
  amount: bigint,
  nonce: bigint,
): Uint8Array {
  const out: number[] = [];
  const tag = new TextEncoder().encode('IOTA_PQ_VAULT_V1');
  out.push(...tag, ...vaultId, ...recipient);
  const amountLe = new Uint8Array(8);
  const av = new DataView(amountLe.buffer);
  av.setBigUint64(0, amount, true);
  out.push(...amountLe);
  const nonceLe = new Uint8Array(8);
  const nv = new DataView(nonceLe.buffer);
  nv.setBigUint64(0, nonce, true);
  out.push(...nonceLe);
  return new Uint8Array(out);
}

function buildStakePayload(
  vaultId: Uint8Array,
  validator: Uint8Array,
  amount: bigint,
  nonce: bigint,
): Uint8Array {
  const out: number[] = [];
  const tag = new TextEncoder().encode('IOTA_PQ_VAULT_STAKE_V1');
  out.push(...tag, ...vaultId, ...validator);
  const amountLe = new Uint8Array(8);
  new DataView(amountLe.buffer).setBigUint64(0, amount, true);
  out.push(...amountLe);
  const nonceLe = new Uint8Array(8);
  new DataView(nonceLe.buffer).setBigUint64(0, nonce, true);
  out.push(...nonceLe);
  return new Uint8Array(out);
}

function buildRotatePayload(
  vaultId: Uint8Array,
  newEd: Uint8Array,
  newSlh: Uint8Array,
  nonce: bigint,
): Uint8Array {
  const out: number[] = [];
  const tag = new TextEncoder().encode('IOTA_PQ_VAULT_ROTATE_V1');
  out.push(...tag, ...vaultId, ...newEd, ...newSlh);
  const nonceLe = new Uint8Array(8);
  new DataView(nonceLe.buffer).setBigUint64(0, nonce, true);
  out.push(...nonceLe);
  return new Uint8Array(out);
}

function dualSign(payload: Uint8Array, edSk: Uint8Array, slhSk: Uint8Array, slhPk: Uint8Array) {
  const edSig = ed25519.sign(payload, edSk);
  const slhSig = slh_dsa_sha2_128s.sign(payload, slhSk, { extraEntropy: false });
  if (!ed25519.verify(edSig, payload, ed25519.getPublicKey(edSk))) {
    throw new Error('ed25519 self-verify failed');
  }
  if (!slh_dsa_sha2_128s.verify(slhSig, payload, slhPk)) {
    throw new Error('slh self-verify failed');
  }
  return { edSig, slhSig };
}

const seed = mnemonicToSeedSync(MNEMONIC);
const edSk = slip10Ed25519(seed);
const edPk = ed25519.getPublicKey(edSk);
const slh = slhKeypairFromSeed(seed);

// Fixed 32-byte object ID bytes used in Move tests (NOT a real on-chain ID).
const vaultId = new Uint8Array(32);
for (let i = 0; i < 32; i++) vaultId[i] = (i * 3 + 1) & 0xff;

const recipient = new Uint8Array(32);
recipient[31] = 0x42;
const validator = new Uint8Array(32);
validator[31] = 0x01;

const withdraw0 = buildWithdrawPayload(vaultId, recipient, 1_000_000_000n, 0n);
const withdrawSigs0 = dualSign(withdraw0, edSk, slh.secretKey, slh.publicKey);

const withdraw1 = buildWithdrawPayload(vaultId, recipient, 1_000_000_000n, 1n);
const withdrawSigs1 = dualSign(withdraw1, edSk, slh.secretKey, slh.publicKey);

const stake0 = buildStakePayload(vaultId, validator, 2_000_000_000n, 0n);
const stakeSigs0 = dualSign(stake0, edSk, slh.secretKey, slh.publicKey);

const newEd = ed25519.getPublicKey(edSk);
const newSlh = slh.publicKey;
const rotate0 = buildRotatePayload(vaultId, newEd, newSlh, 0n);
const rotateSigs0 = dualSign(rotate0, edSk, slh.secretKey, slh.publicKey);

const unstakeId = new Uint8Array(32);
for (let i = 0; i < 32; i++) unstakeId[i] = (i * 5 + 2) & 0xff;
function buildUnstakePayload(vaultId: Uint8Array, stakedId: Uint8Array, nonce: bigint): Uint8Array {
  const out: number[] = [];
  out.push(...new TextEncoder().encode('IOTA_PQ_VAULT_UNSTAKE_V1'), ...vaultId, ...stakedId);
  const nonceLe = new Uint8Array(8);
  new DataView(nonceLe.buffer).setBigUint64(0, nonce, true);
  out.push(...nonceLe);
  return new Uint8Array(out);
}
const unstake0 = buildUnstakePayload(vaultId, unstakeId, 0n);
const unstakeSigs0 = dualSign(unstake0, edSk, slh.secretKey, slh.publicKey);

const out = `// AUTO-GENERATED by cli/scripts/gen-vault-test-vectors.ts — do not hand-edit.

#[test_only]
module iota_pq_vault::vault_test_vectors;

public fun ed25519_pk(): vector<u8> { x"${hex(edPk)}" }
public fun slh_dsa_pk(): vector<u8> { x"${hex(slh.publicKey)}" }

public fun vault_id_bytes(): vector<u8> { x"${hex(vaultId)}" }
public fun recipient_addr(): address { @0x42 }
public fun validator_addr(): address { @0x1 }

public fun withdraw_amount(): u64 { 1_000_000_000 }
public fun stake_amount(): u64 { 2_000_000_000 }

public fun withdraw_payload_0(): vector<u8> { x"${hex(withdraw0)}" }
public fun stake_payload_0(): vector<u8> { x"${hex(stake0)}" }
public fun rotate_payload_0(): vector<u8> { x"${hex(rotate0)}" }
public fun unstake_payload_0(): vector<u8> { x"${hex(unstake0)}" }

public fun withdraw_ed25519_sig_0(): vector<u8> { x"${hex(withdrawSigs0.edSig)}" }
public fun withdraw_slh_sig_0(): vector<u8> { x"${hex(withdrawSigs0.slhSig)}" }

public fun withdraw_ed25519_sig_replay(): vector<u8> { x"${hex(withdrawSigs0.edSig)}" }
public fun withdraw_slh_sig_replay(): vector<u8> { x"${hex(withdrawSigs0.slhSig)}" }

public fun withdraw_ed25519_sig_1(): vector<u8> { x"${hex(withdrawSigs1.edSig)}" }
public fun withdraw_slh_sig_1(): vector<u8> { x"${hex(withdrawSigs1.slhSig)}" }

public fun stake_ed25519_sig_0(): vector<u8> { x"${hex(stakeSigs0.edSig)}" }
public fun stake_slh_sig_0(): vector<u8> { x"${hex(stakeSigs0.slhSig)}" }

public fun rotate_ed25519_sig_0(): vector<u8> { x"${hex(rotateSigs0.edSig)}" }
public fun rotate_slh_sig_0(): vector<u8> { x"${hex(rotateSigs0.slhSig)}" }

public fun unstake_ed25519_sig_0(): vector<u8> { x"${hex(unstakeSigs0.edSig)}" }
public fun unstake_slh_sig_0(): vector<u8> { x"${hex(unstakeSigs0.slhSig)}" }

public fun bad_ed25519_sig(): vector<u8> {
    let mut s = withdraw_ed25519_sig_0();
    let b = *s.borrow(0);
    *s.borrow_mut(0) = b ^ 0xff;
    s
}
`;

const outPath =
  process.argv[2] ??
  join(dirname(fileURLToPath(import.meta.url)), '../../move/tests/vault_test_vectors.move');
writeFileSync(outPath, out.replace(/\r\n/g, '\n'), 'utf8');
console.error(`Wrote ${outPath}`);