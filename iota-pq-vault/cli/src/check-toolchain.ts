#!/usr/bin/env node
/**
 * Pre-flight for testnet protocol 42 (IOTA v1.38.1-rc).
 */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { IotaClient } from '@iota/iota-sdk/client';
import { fetchChainIdBytes } from './chain-id.js';
import { iotaClientUrl } from './env.js';

const sdkVersion: string = (
  JSON.parse(
    readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '../node_modules/@iota/iota-sdk/package.json'),
      'utf8',
    ),
  ) as { version: string }
).version;

const PROTOCOL_42_MIN = 42;

function iotaCliVersion(): string {
  try {
    return execSync('iota --version', { encoding: 'utf8' }).trim();
  } catch {
    return '(iota not in PATH)';
  }
}

function parseProtocolVersion(cfg: { protocolVersion?: string | number }): number {
  return Number(cfg.protocolVersion ?? 0);
}

async function main() {
  const url = iotaClientUrl();
  const client = new IotaClient({ url });
  const [protocol, chainShort] = await Promise.all([
    client.getProtocolConfig(),
    client.getChainIdentifier(),
  ]);
  const proto = parseProtocolVersion(protocol);
  let chainBytes = '(unavailable)';
  try {
    chainBytes = `0x${Buffer.from(await fetchChainIdBytes(client)).toString('hex').slice(0, 16)}…`;
  } catch (e) {
    chainBytes = (e as Error).message;
  }

  const report = {
    iotaCli: iotaCliVersion(),
    iotaSdk: sdkVersion,
    rpcUrl: url,
    protocolVersion: proto,
    maxSupportedProtocolVersion: protocol.maxSupportedProtocolVersion,
    chainIdentifierShort: chainShort,
    chainIdBytesPrefix: chainBytes,
    protocol42Ready: proto >= PROTOCOL_42_MIN,
  };

  console.log(JSON.stringify(report, null, 2));

  if (!report.protocol42Ready) {
    console.error(
      `\nWARN: RPC reports protocolVersion ${proto} < ${PROTOCOL_42_MIN}. ` +
        'After epoch 752 upgrade IOTA CLI to v1.38.1-rc and republish V2 package.',
    );
    process.exitCode = 2;
  }

  if (report.iotaCli.includes('1.23')) {
    console.error(
      '\nWARN: IOTA CLI 1.23.x detected — publish/build for protocol 42 needs v1.38.1-rc (see docs/TESTNET_v1.38.1-rc_PREP.md).',
    );
    if (process.exitCode === 0) process.exitCode = 2;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});