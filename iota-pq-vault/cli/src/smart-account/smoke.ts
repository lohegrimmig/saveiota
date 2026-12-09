#!/usr/bin/env node
import { Ed25519Keypair } from '@iota/iota-sdk/keypairs/ed25519';
import { toHex } from '@iota/iota-sdk/utils';
import { iotaClientUrl } from '../env.js';
import { fetchNetworkStatus, PROTOCOL_42_MIN } from '../network-status.js';
import { IotaClient } from '@iota/iota-sdk/client';
import { smartAccountPackEnabledInCli } from './flags.js';
import { listSmartAccountsByPublicKey } from './rpc.js';

async function main() {
  const url = iotaClientUrl();
  const client = new IotaClient({ url });
  const net = await fetchNetworkStatus(client);

  const gasSk = process.env.IOTA_GAS_PRIVATE_KEY?.trim();
  const pk = gasSk
    ? Ed25519Keypair.fromSecretKey(gasSk).getPublicKey().toIotaBytes()
    : Ed25519Keypair.generate().getPublicKey().toIotaBytes();

  const listing = await listSmartAccountsByPublicKey(url, toHex(pk));

  const report = {
    pack: 'smart-accounts-v0.1',
    cliFlag: smartAccountPackEnabledInCli(),
    rpcUrl: url,
    protocolVersion: net.protocolVersion,
    protocol42Ready: net.protocolVersion >= PROTOCOL_42_MIN,
    smartAccountRpc: listing,
    hint:
      listing.status === 'unsupported'
        ? 'Expected on Devnet with enable_smart_accounts; testnet SA RPC may arrive after protocol 42 stabilises.'
        : undefined,
  };

  console.log(JSON.stringify(report, null, 2));
  if (listing.status === 'error') process.exit(1);
  if (listing.status === 'unsupported') process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});