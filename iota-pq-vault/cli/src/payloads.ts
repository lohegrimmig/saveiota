/** Mirror `iota::address::to_bytes` / `std::bcs::to_bytes` for off-chain signing. */

import { CHAIN_IDENTIFIER_LENGTH } from './chain-id.js';

export function addressToBytes(addr: string): Uint8Array {
  const hex = addr.replace(/^0x/i, '').padStart(64, '0');
  if (hex.length !== 64) throw new Error(`Invalid address length: ${addr}`);
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function objectIdToBytes(objectId: string): Uint8Array {
  return addressToBytes(objectId);
}

export function bcsU64(value: bigint | number): Uint8Array {
  const buf = new Uint8Array(8);
  const v = BigInt(value);
  const view = new DataView(buf.buffer);
  view.setBigUint64(0, v, true);
  return buf;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const n = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(n);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

function assertChainId(chainId: Uint8Array): void {
  if (chainId.length !== CHAIN_IDENTIFIER_LENGTH) {
    throw new Error(`chain_id must be ${CHAIN_IDENTIFIER_LENGTH} bytes, got ${chainId.length}`);
  }
}

export function withdrawPayload(
  vaultId: string,
  recipient: string,
  amount: bigint,
  nonce: bigint,
  chainId: Uint8Array,
): Uint8Array {
  assertChainId(chainId);
  return concat(
    new TextEncoder().encode('IOTA_PQ_VAULT_V2'),
    chainId,
    objectIdToBytes(vaultId),
    addressToBytes(recipient),
    bcsU64(amount),
    bcsU64(nonce),
  );
}

export function stakePayload(
  vaultId: string,
  validator: string,
  amount: bigint,
  nonce: bigint,
  chainId: Uint8Array,
): Uint8Array {
  assertChainId(chainId);
  return concat(
    new TextEncoder().encode('IOTA_PQ_VAULT_STAKE_V2'),
    chainId,
    objectIdToBytes(vaultId),
    addressToBytes(validator),
    bcsU64(amount),
    bcsU64(nonce),
  );
}

export function unstakePayload(
  vaultId: string,
  stakedIotaId: string,
  nonce: bigint,
  chainId: Uint8Array,
): Uint8Array {
  assertChainId(chainId);
  return concat(
    new TextEncoder().encode('IOTA_PQ_VAULT_UNSTAKE_V2'),
    chainId,
    objectIdToBytes(vaultId),
    objectIdToBytes(stakedIotaId),
    bcsU64(nonce),
  );
}

export function rotatePayload(
  vaultId: string,
  newEd25519Pk: Uint8Array,
  newSlhPk: Uint8Array,
  nonce: bigint,
  chainId: Uint8Array,
): Uint8Array {
  assertChainId(chainId);
  return concat(
    new TextEncoder().encode('IOTA_PQ_VAULT_ROTATE_V2'),
    chainId,
    objectIdToBytes(vaultId),
    newEd25519Pk,
    newSlhPk,
    bcsU64(nonce),
  );
}