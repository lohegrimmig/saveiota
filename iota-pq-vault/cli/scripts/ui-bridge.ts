/**
 * Local-only signing bridge: gas private key never sent to the browser.
 */
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { IotaClient } from '@iota/iota-sdk/client';
import { Ed25519Keypair } from '@iota/iota-sdk/keypairs/ed25519';
import { Transaction } from '@iota/iota-sdk/transactions';

const PORT = 39281;
const HOST = '127.0.0.1';
const MAX_BODY = 512 * 1024;
const ALLOWED_ORIGINS = new Set([
  'http://127.0.0.1:5173',
  'http://127.0.0.1:4173',
  'http://localhost:5173',
  'http://localhost:4173',
]);

function assertRpc(url: string) {
  const u = new URL(url);
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('bad rpc protocol');
  const h = u.hostname.toLowerCase();
  if (h === '127.0.0.1' || h === 'localhost') return;
  if (h !== 'api.testnet.iota.cafe' && !h.endsWith('.testnet.iota.cafe')) {
    throw new Error('rpc not allowlisted');
  }
}

function activeAddress(): string {
  const r = spawnSync('iota', ['client', 'active-address'], { encoding: 'utf8', shell: true });
  return r.stdout.trim();
}

function loadGasSigner(): { address: string; signer: Ed25519Keypair } {
  const address = activeAddress();
  const r = spawnSync('iota', ['keytool', 'export', address, '--json'], { encoding: 'utf8', shell: true });
  if (r.status !== 0) throw new Error('keytool export failed');
  const j = JSON.parse(r.stdout) as { exportedPrivateKey: string; key?: { iotaAddress?: string } };
  const signer = Ed25519Keypair.fromSecretKey(j.exportedPrivateKey);
  const sender = signer.getPublicKey().toIotaAddress();
  const expected = j.key?.iotaAddress ?? address;
  if (sender.toLowerCase() !== expected.toLowerCase()) throw new Error('keystore address mismatch');
  return { address: expected, signer };
}

const rate = new Map<string, number[]>();
function rateOk(ip: string): boolean {
  const now = Date.now();
  const w = rate.get(ip) ?? [];
  const recent = w.filter((t) => now - t < 60_000);
  if (recent.length >= 40) return false;
  recent.push(now);
  rate.set(ip, recent);
  return true;
}

function corsOrigin(origin: string | undefined): string | null {
  if (!origin) return null;
  return ALLOWED_ORIGINS.has(origin) ? origin : null;
}

async function signAndExecute(rpcUrl: string, txB64: string) {
  assertRpc(rpcUrl);
  const raw = Buffer.from(txB64, 'base64');
  if (raw.length > 256 * 1024) throw new Error('transaction too large');

  const { address, signer } = loadGasSigner();
  const client = new IotaClient({ url: rpcUrl });
  const tx = Transaction.from(new Uint8Array(raw));
  const result = await client.signAndExecuteTransaction({
    signer,
    transaction: tx,
    options: { showEffects: true },
  });
  return { digest: result.digest, gasAddress: address };
}

const server = http.createServer((req, res) => {
  const ip = req.socket.remoteAddress ?? '';
  if (ip !== '127.0.0.1' && ip !== '::1' && ip !== '::ffff:127.0.0.1') {
    res.writeHead(403);
    res.end();
    return;
  }
  if (!rateOk(ip)) {
    res.writeHead(429);
    res.end('rate limit');
    return;
  }

  const origin = corsOrigin(req.headers.origin);
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'OPTIONS') {
    res.writeHead(origin ? 204 : 403);
    res.end();
    return;
  }

  if (req.url === '/api/gas-address' && req.method === 'GET') {
    if (!origin) {
      res.writeHead(403);
      res.end();
      return;
    }
    try {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ address: activeAddress() }));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: String(e) }));
    }
    return;
  }

  if (req.url === '/api/sign-and-execute' && req.method === 'POST') {
    if (!origin) {
      res.writeHead(403);
      res.end();
      return;
    }
    let body = '';
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        res.writeHead(413);
        res.end();
        req.destroy();
        return;
      }
      body += chunk;
    });
    req.on('end', () => {
      void (async () => {
        try {
          const parsed = JSON.parse(body) as { rpcUrl: string; transaction: string };
          const out = await signAndExecute(parsed.rpcUrl, parsed.transaction);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(out));
        } catch (e) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: String(e) }));
        }
      })();
    });
    return;
  }

  res.writeHead(404);
  res.end();
});

server.listen(PORT, HOST, () => {
  console.error(`PQ-Vault bridge on http://${HOST}:${PORT} (sign-only, localhost)`);
});