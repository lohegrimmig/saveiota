import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable: ${name}`);
  return v;
}

export function mnemonicFromEnvOrArgv(argv: string[]): string {
  const fromEnv = process.env.IOTA_PQ_VAULT_MNEMONIC;
  if (fromEnv) return fromEnv.trim();
  if (argv.length > 0) return argv.join(' ');
  throw new Error('Provide mnemonic via IOTA_PQ_VAULT_MNEMONIC or CLI args');
}

/** Best-effort read of active IOTA CLI network URL (local-only, no telemetry). */
export function iotaClientUrl(): string {
  if (process.env.IOTA_RPC_URL) return process.env.IOTA_RPC_URL;
  const clientYaml = join(homedir(), '.iota', 'iota_config', 'client.yaml');
  if (existsSync(clientYaml)) {
    const text = readFileSync(clientYaml, 'utf8');
    const m = text.match(/rpc_url:\s*["']?([^"'\n]+)/);
    if (m?.[1]) return m[1].trim();
  }
  return 'https://api.testnet.iota.cafe';
}

/** Shared `IotaSystemState` object (not the `iota_system` package at `0x3`). */
export const IOTA_SYSTEM_STATE_TESTNET =
  '0x0000000000000000000000000000000000000000000000000000000000000005';