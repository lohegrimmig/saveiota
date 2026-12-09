import { fromBase58 } from '@iota/bcs';
import { IotaClient } from '@iota/iota-sdk/client';
import { toHex } from '@iota/iota-sdk/utils';

/** Matches `tx_context::chain_identifier` / genesis checkpoint digest bytes (32). */
export const CHAIN_IDENTIFIER_LENGTH = 32;

/** IOTA Rebased testnet genesis checkpoint (base58), same as `iota-types` chain id. */
export const TESTNET_GENESIS_CHECKPOINT_BASE58 =
  '3MhPzSaSTHGffwPSV2Ws2DaK8LR8DBGPozTd2CbiJRwe';

export function chainIdBytesFromCheckpointDigestBase58(digestBase58: string): Uint8Array {
  const bytes = fromBase58(digestBase58);
  if (bytes.length !== CHAIN_IDENTIFIER_LENGTH) {
    throw new Error(`Chain id must be ${CHAIN_IDENTIFIER_LENGTH} bytes, got ${bytes.length}`);
  }
  return bytes;
}

export function testnetChainIdBytes(): Uint8Array {
  return chainIdBytesFromCheckpointDigestBase58(TESTNET_GENESIS_CHECKPOINT_BASE58);
}

/**
 * Resolve signing chain id: checkpoint 0 digest (32 bytes), same as on-chain
 * `tx_context::chain_identifier`. Verifies RPC short id matches digest prefix.
 */
export async function fetchChainIdBytes(client: IotaClient): Promise<Uint8Array> {
  const [checkpoint, shortId] = await Promise.all([
    client.getCheckpoint({ id: '0' }),
    client.getChainIdentifier(),
  ]);
  const bytes = chainIdBytesFromCheckpointDigestBase58(checkpoint.digest);
  const normShort = shortId.replace(/^0x/i, '').toLowerCase();
  const normFull = toHex(bytes).replace(/^0x/i, '').toLowerCase();
  if (!normFull.startsWith(normShort)) {
    throw new Error(
      `Chain id prefix mismatch: checkpoint digest 0x${normFull} vs RPC short ${normShort}`,
    );
  }
  return bytes;
}