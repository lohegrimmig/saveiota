#!/usr/bin/env node
/**
 * Measure gas for a hybrid-auth withdraw (includes SLH-DSA verify on-chain).
 * Dry-run by default (no nonce spent). Set BENCHMARK_EXECUTE=1 to submit one real tx.
 */
import { IotaClient } from '@iota/iota-sdk/client';
import { Ed25519Keypair } from '@iota/iota-sdk/keypairs/ed25519';
import { Transaction } from '@iota/iota-sdk/transactions';
import { execSync } from 'node:child_process';
import { dualSign, deriveHybridKeysFromMnemonic, IOTA_ED25519_PATH } from './keys.js';
import { fetchChainIdBytes } from './chain-id.js';
import { signingChainIdForVault } from './vault-chain-id.js';
import { withdrawPayload } from './payloads.js';
import { iotaClientUrl, mnemonicFromEnvOrArgv, requireEnv } from './env.js';

const MODULE = 'pq_vault';
const IOTA_TYPE = '0x2::iota::IOTA';

function iotaCliVersion(): string {
  try {
    return execSync('iota --version', { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function gasFromEffects(effects: unknown) {
  const e = effects as {
    gasUsed?: { computationCost?: string; storageCost?: string; storageRebate?: string };
    V1?: { gasUsed?: { computationCost?: string; storageCost?: string; storageRebate?: string } };
  };
  const g = e?.V1?.gasUsed ?? e?.gasUsed;
  if (!g) throw new Error('Missing effects gasUsed');
  const computationCost = BigInt(g.computationCost ?? 0);
  const storageCost = BigInt(g.storageCost ?? 0);
  const storageRebate = BigInt(g.storageRebate ?? 0);
  const netGas = computationCost + storageCost - storageRebate;
  return { computationCost, storageCost, storageRebate, netGas };
}

async function main() {
  const mnemonic = mnemonicFromEnvOrArgv(process.argv.slice(2));
  const vaultId = requireEnv('IOTA_PQ_VAULT_ID');
  const packageId = requireEnv('IOTA_PQ_VAULT_PACKAGE_ID');
  const recipient = requireEnv('RECIPIENT_ADDRESS');
  const amountNanos = process.env.WITHDRAW_NANOS
    ? BigInt(process.env.WITHDRAW_NANOS)
    : 1_000_000n;

  const gasSecret = process.env.IOTA_GAS_PRIVATE_KEY?.trim();
  const gasKeypair = gasSecret
    ? Ed25519Keypair.fromSecretKey(gasSecret)
    : Ed25519Keypair.deriveKeypair(mnemonic, IOTA_ED25519_PATH);
  const keys = deriveHybridKeysFromMnemonic(mnemonic);
  const client = new IotaClient({ url: iotaClientUrl() });

  const [chainId, chainShort, protocol, vaultObj] = await Promise.all([
    signingChainIdForVault(client, vaultId),
    client.getChainIdentifier(),
    client.getProtocolConfig(),
    client.getObject({ id: vaultId, options: { showContent: true } }),
  ]);
  const fields = (vaultObj.data?.content as { fields?: { nonce?: string } })?.fields;
  const nonce = BigInt(fields?.nonce ?? process.env.VAULT_NONCE ?? '0');
  const rpcChainId = await fetchChainIdBytes(client);
  if (rpcChainId.length !== chainId.length) {
    throw new Error('RPC chain id length mismatch');
  }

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
  tx.setSenderIfNotSet(gasKeypair.toIotaAddress());

  const built = await tx.build({ client });
  const dry = await client.dryRunTransactionBlock({ transactionBlock: built });
  const dryGas = gasFromEffects(dry.effects);

  const report: Record<string, string> = {
    mode: 'dry-run',
    rpcUrl: iotaClientUrl(),
    protocolVersion: String(protocol.protocolVersion ?? ''),
    chainIdentifierShort: chainShort,
    packageId,
    vaultId,
    withdrawNanos: amountNanos.toString(),
    nonce: nonce.toString(),
    iotaCliVersion: iotaCliVersion(),
    computationCost: dryGas.computationCost.toString(),
    storageCost: dryGas.storageCost.toString(),
    storageRebate: dryGas.storageRebate.toString(),
    netGas: dryGas.netGas.toString(),
  };

  if (process.env.BENCHMARK_EXECUTE === '1') {
    const result = await client.signAndExecuteTransaction({
      signer: gasKeypair,
      transaction: tx,
      options: { showEffects: true },
    });
    await client.waitForTransaction({ digest: result.digest });
    const liveGas = gasFromEffects(result.effects);
    report.mode = 'executed';
    report.digest = result.digest;
    report.computationCost = liveGas.computationCost.toString();
    report.storageCost = liveGas.storageCost.toString();
    report.storageRebate = liveGas.storageRebate.toString();
    report.netGas = liveGas.netGas.toString();
  }

  console.log(JSON.stringify(report, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});