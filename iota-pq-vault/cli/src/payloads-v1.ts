/** V1 signing payloads (no chain_id) — must match legacy `pq_vault` on the original package id. */

import {
  addressToBytes,
  bcsU64,
  objectIdToBytes,
} from './payloads.js';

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

export function withdrawPayloadV1(
  vaultId: string,
  recipient: string,
  amount: bigint,
  nonce: bigint,
): Uint8Array {
  return concat(
    new TextEncoder().encode('IOTA_PQ_VAULT_V1'),
    objectIdToBytes(vaultId),
    addressToBytes(recipient),
    bcsU64(amount),
    bcsU64(nonce),
  );
}

export function stakePayloadV1(
  vaultId: string,
  validator: string,
  amount: bigint,
  nonce: bigint,
): Uint8Array {
  return concat(
    new TextEncoder().encode('IOTA_PQ_VAULT_STAKE_V1'),
    objectIdToBytes(vaultId),
    addressToBytes(validator),
    bcsU64(amount),
    bcsU64(nonce),
  );
}

export function unstakePayloadV1(vaultId: string, stakedIotaId: string, nonce: bigint): Uint8Array {
  return concat(
    new TextEncoder().encode('IOTA_PQ_VAULT_UNSTAKE_V1'),
    objectIdToBytes(vaultId),
    objectIdToBytes(stakedIotaId),
    bcsU64(nonce),
  );
}