#!/usr/bin/env node
import { IotaClient } from '@iota/iota-sdk/client';
import { Ed25519Keypair } from '@iota/iota-sdk/keypairs/ed25519';
import { Transaction } from '@iota/iota-sdk/transactions';
import { dualSign, deriveHybridKeysFromMnemonic, IOTA_ED25519_PATH } from './keys.js';
import { signingChainIdForVault } from './vault-chain-id.js';
import { withdrawPayload } from './payloads.js';
import { iotaClientUrl, mnemonicFromEnvOrArgv, requireEnv } from './env.js';

const MODULE = 'pq_vault';
const IOTA_TYPE = '0x2::iota::IOTA';

async function main() {
  const mnemonic = mnemonicFromEnvOrArgv(process.argv.slice(2));
  const vaultId = requireEnv('IOTA_PQ_VAULT_ID');
  const packageId = requireEnv('IOTA_PQ_VAULT_PACKAGE_ID');
  const recipient = requireEnv('RECIPIENT_ADDRESS');
  const amountNanos = process.env.WITHDRAW_NANOS
    ? BigInt(process.env.WITHDRAW_NANOS)
    : (() => {
        const raw = process.env.WITHDRAW_IOTA ?? requireEnv('WITHDRAW_IOTA');
        if (raw.includes('.')) {
          const [whole, frac = ''] = raw.split('.');
          const fracPadded = (frac + '000000000').slice(0, 9);
          return BigInt(whole || '0') * 1_000_000_000n + BigInt(fracPadded);
        }
        return BigInt(raw) * 1_000_000_000n;
      })();

  const gasSecret = process.env.IOTA_GAS_PRIVATE_KEY?.trim();
  const gasKeypair = gasSecret
    ? Ed25519Keypair.fromSecretKey(gasSecret)
    : Ed25519Keypair.deriveKeypair(mnemonic, IOTA_ED25519_PATH);
  const keys = deriveHybridKeysFromMnemonic(mnemonic);
  const client = new IotaClient({ url: iotaClientUrl() });

  const vaultObj = await client.getObject({ id: vaultId, options: { showContent: true } });
  const fields = (vaultObj.data?.content as { fields?: { nonce?: string } })?.fields;
  const nonce = BigInt(fields?.nonce ?? process.env.VAULT_NONCE ?? '0');

  const chainId = await signingChainIdForVault(client, vaultId);
  const payload = withdrawPayload(vaultId, recipient, amountNanos, nonce, chainId);
  const { ed25519Signature, slhDsaSignature } = dualSign(payload, keys);

  const tx = new Transaction();
  tx.moveCall({
    target: `${packageId}::${MODULE}::withdraw`,
    typeArguments: [IOTA_TYPE],
    arguments: [
      tx.object(vaultId),
      tx.pure.address(recipient),
      tx.pure.u64(amountNanos),
      tx.pure.vector('u8', [...ed25519Signature]),
      tx.pure.vector('u8', [...slhDsaSignature]),
    ],
  });

  const result = await client.signAndExecuteTransaction({
    signer: gasKeypair,
    transaction: tx,
    options: { showEffects: true },
  });
  await client.waitForTransaction({ digest: result.digest });
  console.log(JSON.stringify({ digest: result.digest, nonceUsed: nonce.toString() }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});