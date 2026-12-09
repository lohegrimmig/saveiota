import { IotaClient } from '@iota/iota-sdk/client';
import { fetchChainIdBytes } from './chain-id.js';

export const PROTOCOL_42_MIN = 42;

export type NetworkStatus = {
  protocolVersion: number;
  maxSupportedProtocolVersion: string | number;
  chainShort: string;
  protocol42Ready: boolean;
};

export async function fetchNetworkStatus(client: IotaClient): Promise<NetworkStatus> {
  const [cfg, chainShort] = await Promise.all([
    client.getProtocolConfig(),
    client.getChainIdentifier(),
  ]);
  const protocolVersion = Number(cfg.protocolVersion ?? 0);
  await fetchChainIdBytes(client);
  return {
    protocolVersion,
    maxSupportedProtocolVersion: cfg.maxSupportedProtocolVersion ?? '?',
    chainShort,
    protocol42Ready: protocolVersion >= PROTOCOL_42_MIN,
  };
}

export function vaultHasChainIdField(fields: Record<string, unknown> | undefined): boolean {
  return Array.isArray(fields?.chain_id);
}