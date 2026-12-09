import { IotaClient } from '@iota/iota-sdk/client';
import { CHAIN_IDENTIFIER_LENGTH, fetchChainIdBytes } from './chain-id.js';

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** On-chain `PQVault.chain_id` field (vector<u8> in BCS object content). */
export function chainIdFromVaultFields(fields: Record<string, unknown> | undefined): Uint8Array {
  const raw = fields?.chain_id;
  if (!Array.isArray(raw)) {
    throw new Error('Vault object missing chain_id — redeploy with V2 package or refresh RPC object');
  }
  const bytes = Uint8Array.from(raw as number[]);
  if (bytes.length !== CHAIN_IDENTIFIER_LENGTH) {
    throw new Error(`Vault chain_id length ${bytes.length}, expected ${CHAIN_IDENTIFIER_LENGTH}`);
  }
  return bytes;
}

/**
 * Chain bytes for signing: must match vault.chain_id (frozen at create_vault).
 * Cross-checks RPC genesis id when available.
 */
export async function signingChainIdForVault(
  client: IotaClient,
  vaultId: string,
): Promise<Uint8Array> {
  const vaultObj = await client.getObject({ id: vaultId, options: { showContent: true } });
  const fields = (vaultObj.data?.content as { fields?: Record<string, unknown> })?.fields;
  const onChain = chainIdFromVaultFields(fields);
  const rpc = await fetchChainIdBytes(client);
  if (!bytesEqual(onChain, rpc)) {
    throw new Error(
      'Vault chain_id does not match this RPC network — wrong vault ID or network mismatch',
    );
  }
  return onChain;
}