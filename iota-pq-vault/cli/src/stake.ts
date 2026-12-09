#!/usr/bin/env node
import { IotaClient } from '@iota/iota-sdk/client';
import { Ed25519Keypair } from '@iota/iota-sdk/keypairs/ed25519';
import { Transaction } from '@iota/iota-sdk/transactions';
import { dualSign, deriveHybridKeysFromMnemonic, IOTA_ED25519_PATH } from './keys.js';
import {
  assertPackageMatchesVault,
  buildStakePayload,
  buildUnstakePayload,
  releaseHintFromEraSlug,
  resolveVaultOperation,
} from './vault-operation.js';
import { IOTA_SYSTEM_STATE_TESTNET, iotaClientUrl, mnemonicFromEnvOrArgv, requireEnv } from './env.js';

const MODULE = 'pq_vault';
const IOTA_TYPE = '0x2::iota::IOTA';
const NANOS = 1_000_000_000n;

function parseIotaAmount(raw: string): bigint {
  const t = raw.trim();
  if (t.includes('.')) {
    const [whole, frac = ''] = t.split('.');
    const fracPadded = (frac + '000000000').slice(0, 9);
    return BigInt(whole || '0') * NANOS + BigInt(fracPadded);
  }
  return BigInt(t) * NANOS;
}

async function vaultNonce(client: IotaClient, vaultId: string): Promise<bigint> {
  const vaultObj = await client.getObject({ id: vaultId, options: { showContent: true } });
  const fields = (vaultObj.data?.content as { fields?: { nonce?: string } })?.fields;
  return BigInt(fields?.nonce ?? '0');
}

async function runStake() {
  const mnemonic = mnemonicFromEnvOrArgv(process.argv.slice(2));
  const vaultId = requireEnv('IOTA_PQ_VAULT_ID');
  const packageId = requireEnv('IOTA_PQ_VAULT_PACKAGE_ID');
  const validator = requireEnv('VALIDATOR_ADDRESS');
  const systemState = process.env.IOTA_SYSTEM_STATE_ID ?? IOTA_SYSTEM_STATE_TESTNET;
  const amountNanos = parseIotaAmount(process.env.STAKE_IOTA ?? requireEnv('STAKE_IOTA'));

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
  const nonce = await vaultNonce(client, vaultId);
  const payload = buildStakePayload(ctx, vaultId, validator, amountNanos, nonce);
  const sigs = dualSign(payload, keys);

  const tx = new Transaction();
  tx.moveCall({
    target: `${ctx.packageId}::${MODULE}::stake_from_vault`,
    arguments: [
      tx.object(vaultId),
      tx.object(systemState),
      tx.pure.address(validator),
      tx.pure.u64(amountNanos),
      tx.pure.vector('u8', [...sigs.ed25519Signature]),
      tx.pure.vector('u8', [...sigs.slhDsaSignature]),
    ],
  });

  const result = await client.signAndExecuteTransaction({
    signer: gasKeypair,
    transaction: tx,
    options: { showObjectChanges: true },
  });
  await client.waitForTransaction({ digest: result.digest });
  const staked = result.objectChanges?.filter(
    (c) => c.type === 'created' && 'objectType' in c && String(c.objectType).includes('StakedIota'),
  );
  console.log(JSON.stringify({ action: 'stake_from_vault', digest: result.digest, stakedCreated: staked }, null, 2));
}

async function runUnstake() {
  const mnemonic = mnemonicFromEnvOrArgv(process.argv.slice(2));
  const vaultId = requireEnv('IOTA_PQ_VAULT_ID');
  const packageId = requireEnv('IOTA_PQ_VAULT_PACKAGE_ID');
  const stakedId = requireEnv('STAKED_IOTA_ID');
  const systemState = process.env.IOTA_SYSTEM_STATE_ID ?? IOTA_SYSTEM_STATE_TESTNET;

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
  const nonce = await vaultNonce(client, vaultId);
  const payload = buildUnstakePayload(ctx, vaultId, stakedId, nonce);
  const sigs = dualSign(payload, keys);

  const tx = new Transaction();
  tx.moveCall({
    target: `${ctx.packageId}::${MODULE}::unstake_to_vault`,
    arguments: [
      tx.object(vaultId),
      tx.object(systemState),
      tx.pure.id(stakedId),
      tx.pure.vector('u8', [...sigs.ed25519Signature]),
      tx.pure.vector('u8', [...sigs.slhDsaSignature]),
    ],
  });

  const result = await client.signAndExecuteTransaction({ signer: gasKeypair, transaction: tx });
  await client.waitForTransaction({ digest: result.digest });
  console.log(JSON.stringify({ action: 'unstake_to_vault', digest: result.digest }, null, 2));
}

async function main() {
  if (process.argv.includes('--unstake')) {
    await runUnstake();
  } else {
    await runStake();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});