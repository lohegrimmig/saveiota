import { fromHex } from '@iota/bcs';
import { toHex } from '@iota/iota-sdk/utils';

export type SmartAccountListResult =
  | { status: 'ok'; ids: string[] }
  | { status: 'unsupported'; message: string }
  | { status: 'error'; message: string };

/**
 * JSON-RPC `iotax_getSmartAccounts` (IOTA v1.38+ full nodes).
 * @param publicKeyHex 32-byte Ed25519 public key as hex (with or without 0x).
 */
export async function listSmartAccountsByPublicKey(
  rpcUrl: string,
  publicKeyHex: string,
): Promise<SmartAccountListResult> {
  let hex = publicKeyHex.replace(/^0x/i, '');
  if (hex.length > 64) hex = hex.slice(-64);
  if (hex.length < 64) hex = hex.padStart(64, '0');
  const bytes = fromHex(`0x${hex}`);
  const body = {
    jsonrpc: '2.0',
    id: 1,
    method: 'iotax_getSmartAccounts',
    params: [{ publicKey: toHex(bytes) }],
  };
  try {
    const res = await fetch(rpcUrl.replace(/\/$/, ''), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as {
      error?: { message?: string; code?: number };
      result?: { smartAccounts?: string[] } | string[];
    };
    if (json.error) {
      const msg = json.error.message ?? 'RPC error';
      if (
        json.error.code === -32601 ||
        /not found|unknown method|invalid params/i.test(msg)
      ) {
        return {
          status: 'unsupported',
          message:
            'iotax_getSmartAccounts not available or wrong params on this RPC (need v1.38+ / SA indexing)',
        };
      }
      return { status: 'error', message: msg };
    }
    const raw = json.result;
    const ids = Array.isArray(raw) ? raw : (raw?.smartAccounts ?? []);
    return { status: 'ok', ids };
  } catch (e) {
    return { status: 'error', message: (e as Error).message };
  }
}