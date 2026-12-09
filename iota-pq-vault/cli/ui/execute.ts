import { IotaClient } from '@iota/iota-sdk/client';
import { Ed25519Keypair } from '@iota/iota-sdk/keypairs/ed25519';
import { Transaction } from '@iota/iota-sdk/transactions';
import { t } from './i18n.js';
import { assertSafeRpcUrl } from './security.js';

const BRIDGE = 'http://127.0.0.1:39281';

export type GasMode = 'same' | 'separate' | 'bridge';

function bytesToBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]!);
  return btoa(s);
}

export async function signAndExecute(
  client: IotaClient,
  tx: Transaction,
  rpcUrl: string,
  gasMode: GasMode,
  gasKeypair: () => Promise<Ed25519Keypair>,
  bridgeReady: boolean,
): Promise<{ digest: string }> {
  assertSafeRpcUrl(rpcUrl);
  if (gasMode === 'bridge') {
    if (!bridgeReady) throw new Error(t('errors.bridgeNotConnected'));
    const addrRes = await fetch(`${BRIDGE}/api/gas-address`, { credentials: 'omit' });
    if (!addrRes.ok) throw new Error(t('errors.bridgeGasHttp', { status: addrRes.status }));
    const { address } = (await addrRes.json()) as { address?: string };
    if (!address?.startsWith('0x')) throw new Error(t('errors.bridgeNoAddress'));
    tx.setSenderIfNotSet(address);
    const bytes = await tx.build({ client });
    const res = await fetch(`${BRIDGE}/api/sign-and-execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      body: JSON.stringify({
        rpcUrl: rpcUrl.trim(),
        transaction: bytesToBase64(bytes),
      }),
    });
    const json = (await res.json()) as { digest?: string; error?: string };
    if (!res.ok) throw new Error(json.error ?? t('errors.bridgeHttp', { status: res.status }));
    if (!json.digest) throw new Error(t('errors.bridgeNoDigest'));
    await client.waitForTransaction({ digest: json.digest });
    return { digest: json.digest };
  }
  const signer = await gasKeypair();
  const result = await client.signAndExecuteTransaction({
    signer,
    transaction: tx,
    options: { showObjectChanges: true },
  });
  await client.waitForTransaction({ digest: result.digest });
  return { digest: result.digest };
}