#!/usr/bin/env node
import { IotaClient } from '@iota/iota-sdk/client';
import { Ed25519Keypair } from '@iota/iota-sdk/keypairs/ed25519';
import { Transaction } from '@iota/iota-sdk/transactions';
import { IOTA_ED25519_PATH } from './keys.js';
import { iotaClientUrl, mnemonicFromEnvOrArgv, requireEnv } from './env.js';

const MODULE = 'pq_vault';
const IOTA_TYPE = '0x2::iota::IOTA';
const NANOS_PER_IOTA = 1_000_000_000n;

function gasKeypairFromEnv(mnemonic?: string): Ed25519Keypair {
  const gasSecret = process.env.IOTA_GAS_PRIVATE_KEY?.trim();
  if (gasSecret) return Ed25519Keypair.fromSecretKey(gasSecret);
  if (!mnemonic) throw new Error('Set IOTA_GAS_PRIVATE_KEY or IOTA_PQ_VAULT_MNEMONIC');
  return Ed25519Keypair.deriveKeypair(mnemonic, IOTA_ED25519_PATH);
}

async function main() {
  const vaultId = requireEnv('IOTA_PQ_VAULT_ID');
  const packageId = requireEnv('IOTA_PQ_VAULT_PACKAGE_ID');
  const raw = process.env.DEPOSIT_IOTA ?? requireEnv('DEPOSIT_IOTA');
  const amountNanos = raw.includes('.')
    ? (() => {
        const [whole, frac = ''] = raw.trim().split('.');
        const fracPadded = (frac + '000000000').slice(0, 9);
        return BigInt(whole || '0') * NANOS_PER_IOTA + BigInt(fracPadded);
      })()
    : BigInt(raw) * NANOS_PER_IOTA;

  let mnemonic: string | undefined;
  try {
    mnemonic = mnemonicFromEnvOrArgv(process.argv.slice(2));
  } catch {
    mnemonic = undefined;
  }

  const gasKeypair = gasKeypairFromEnv(mnemonic);
  const client = new IotaClient({ url: iotaClientUrl() });

  const tx = new Transaction();
  const [coin] = tx.splitCoins(tx.gas, [tx.pure.u64(amountNanos)]);
  tx.moveCall({
    target: `${packageId}::${MODULE}::deposit`,
    typeArguments: [IOTA_TYPE],
    arguments: [tx.object(vaultId), coin],
  });

  const result = await client.signAndExecuteTransaction({
    signer: gasKeypair,
    transaction: tx,
    options: { showObjectChanges: true, showEffects: true },
  });
  await client.waitForTransaction({ digest: result.digest });
  console.log(
    JSON.stringify(
      { digest: result.digest, depositedNanos: amountNanos.toString(), objectChanges: result.objectChanges },
      null,
      2,
    ),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});