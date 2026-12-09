#!/usr/bin/env node
import { IotaClient } from '@iota/iota-sdk/client';
import { Ed25519Keypair } from '@iota/iota-sdk/keypairs/ed25519';
import { Transaction } from '@iota/iota-sdk/transactions';
import { dualSign, deriveHybridKeysFromMnemonic, IOTA_ED25519_PATH } from './keys.js';
import {
  assertPackageMatchesVault,
  buildWithdrawPayload,
  releaseHintFromEraSlug,
  resolveVaultOperation,
} from './vault-operation.js';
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

  const ctx = await resolveVaultOperation(
    client,
    vaultId,
    releaseHintFromEraSlug(process.env.IOTA_PQ_VAULT_ERA_SLUG),
  );
  assertPackageMatchesVault(ctx, packageId);
  const movePackageId = ctx.packageId;
  const nonce = BigInt((ctx.fields.nonce as string) ?? process.env.VAULT_NONCE ?? '0');

  const payload = buildWithdrawPayload(ctx, vaultId, recipient, amountNanos, nonce);
  const { ed25519Signature, slhDsaSignature } = dualSign(payload, keys);

  const tx = new Transaction();
  tx.moveCall({
    target: `${movePackageId}::${MODULE}::withdraw`,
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