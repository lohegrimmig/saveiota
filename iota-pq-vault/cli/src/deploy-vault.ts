#!/usr/bin/env node
import { IotaClient } from '@iota/iota-sdk/client';
import { Ed25519Keypair } from '@iota/iota-sdk/keypairs/ed25519';
import { Transaction } from '@iota/iota-sdk/transactions';
import { deriveHybridKeysFromMnemonic, IOTA_ED25519_PATH } from './keys.js';
import { fetchChainIdBytes } from './chain-id.js';
import { iotaClientUrl, mnemonicFromEnvOrArgv, requireEnv } from './env.js';

const MODULE = 'pq_vault';
const IOTA_TYPE = '0x2::iota::IOTA';

async function main() {
  const mnemonic = mnemonicFromEnvOrArgv(process.argv.slice(2));
  const packageId = requireEnv('IOTA_PQ_VAULT_PACKAGE_ID');
  const depositIota = Number(process.env.DEPOSIT_IOTA ?? '0');

  const gasSecret = process.env.IOTA_GAS_PRIVATE_KEY?.trim();
  const gasKeypair = gasSecret
    ? Ed25519Keypair.fromSecretKey(gasSecret)
    : Ed25519Keypair.deriveKeypair(mnemonic, IOTA_ED25519_PATH);
  const hybrid = deriveHybridKeysFromMnemonic(mnemonic);
  const client = new IotaClient({ url: iotaClientUrl() });
  const chainId = await fetchChainIdBytes(client);

  const tx = new Transaction();
  tx.moveCall({
    target: `${packageId}::${MODULE}::create_vault`,
    typeArguments: [IOTA_TYPE],
    arguments: [
      tx.pure.vector('u8', [...hybrid.ed25519.publicKey]),
      tx.pure.vector('u8', [...hybrid.slhDsaSha2128s.publicKey]),
      tx.pure.u8(1),
      tx.pure.vector('u8', [...chainId]),
    ],
  });

  if (depositIota > 0) {
    console.warn(
      'DEPOSIT_IOTA ignored on create: fund the vault in a second transaction once you have IOTA_PQ_VAULT_ID.',
    );
  }

  const result = await client.signAndExecuteTransaction({
    signer: gasKeypair,
    transaction: tx,
    options: { showObjectChanges: true, showEffects: true },
  });
  await client.waitForTransaction({ digest: result.digest });
  console.log(JSON.stringify({ digest: result.digest, objectChanges: result.objectChanges }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});