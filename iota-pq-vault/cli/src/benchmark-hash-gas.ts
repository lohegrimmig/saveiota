#!/usr/bin/env node
/**
 * Gas benchmark: SHA-256 vs BLAKE2b-256 inside Move on IOTA Rebased.
 *
 * Calls the standalone `hash_bench` package via devInspect (read-only, no signing,
 * no gas spent) and reports computationCost per variant:
 *
 *   thash_*   — the SLH-DSA verifier hot loop (102-byte input, truncate to 16),
 *               default 2,099 iterations ≈ one SLH-DSA-SHA2-128s verify
 *   raw_*     — plain hashing of a fixed-size input (scaling with length)
 *   *_baseline — same loop without the hash → isolates the native hash cost
 *
 * Env:
 *   IOTA_HASH_BENCH_PACKAGE_ID  (required; from `npm run hash-bench:publish`)
 *   IOTA_RPC_URL                (optional; default: active iota client env / testnet)
 *   BENCH_SENDER                (optional; any address, devInspect does not sign)
 *   BENCH_ITERS                 (optional; default 2099)
 *   BENCH_RAW_ITERS             (optional; default 200)
 *   BENCH_RAW_LENS              (optional; default "32,102,224,624")
 *   WITHDRAW_COMPUTATION_COST   (optional; reference, default 2576000000 from GAS_BENCHMARK.md)
 */
import { IotaClient } from '@iota/iota-sdk/client';
import { Transaction } from '@iota/iota-sdk/transactions';
import { iotaClientUrl, requireEnv } from './env.js';

const MODULE = 'hash_bench';

type Gas = { computationCost: bigint; storageCost: bigint; storageRebate: bigint };

function gasFromEffects(effects: unknown): Gas {
  const e = effects as {
    gasUsed?: Record<string, string>;
    V1?: { gasUsed?: Record<string, string> };
  };
  const g = e?.V1?.gasUsed ?? e?.gasUsed;
  if (!g) throw new Error('Missing effects.gasUsed');
  return {
    computationCost: BigInt(g.computationCost ?? 0),
    storageCost: BigInt(g.storageCost ?? 0),
    storageRebate: BigInt(g.storageRebate ?? 0),
  };
}

function hex(bytes: number[] | Uint8Array): string {
  return Buffer.from(bytes).toString('hex');
}

/** Decode the BCS `vector<u8>` return value (ULEB128 length prefix + bytes). */
function decodeVecU8(bcs: number[]): number[] {
  let len = 0;
  let shift = 0;
  let i = 0;
  for (;;) {
    const b = bcs[i++];
    len |= (b & 0x7f) << shift;
    if ((b & 0x80) === 0) break;
    shift += 7;
  }
  return bcs.slice(i, i + len);
}

async function inspect(
  client: IotaClient,
  sender: string,
  packageId: string,
  fn: string,
  args: bigint[],
): Promise<{ gas: Gas; digest: string }> {
  const tx = new Transaction();
  tx.moveCall({
    target: `${packageId}::${MODULE}::${fn}`,
    arguments: args.map((a) => tx.pure.u64(a)),
  });
  const res = await client.devInspectTransactionBlock({ sender, transactionBlock: tx });
  if (res.error) throw new Error(`${fn}(${args.join(', ')}) failed: ${res.error}`);
  const ret = res.results?.[0]?.returnValues?.[0]?.[0] as number[] | undefined;
  return { gas: gasFromEffects(res.effects), digest: ret ? hex(decodeVecU8(ret)) : '' };
}

const fmt = (n: bigint) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '_');
const pct = (a: bigint, b: bigint) => (b === 0n ? 'n/a' : `${((Number(a) / Number(b)) * 100).toFixed(1)} %`);

async function main() {
  const packageId = requireEnv('IOTA_HASH_BENCH_PACKAGE_ID');
  const sender = process.env.BENCH_SENDER ?? `0x${'0'.repeat(63)}1`;
  const iters = BigInt(process.env.BENCH_ITERS ?? '2099');
  const rawIters = BigInt(process.env.BENCH_RAW_ITERS ?? '200');
  const rawLens = (process.env.BENCH_RAW_LENS ?? '32,102,224,624').split(',').map((s) => BigInt(s.trim()));
  const withdrawCost = BigInt(process.env.WITHDRAW_COMPUTATION_COST ?? '2576000000');

  const rpcUrl = iotaClientUrl();
  const client = new IotaClient({ url: rpcUrl });
  const [chain, protocol, refGasPrice] = await Promise.all([
    client.getChainIdentifier(),
    client.getProtocolConfig(),
    client.getReferenceGasPrice(),
  ]);

  // Fixed per-tx overhead (call with 0 iterations) so it can be subtracted.
  const empty = await inspect(client, sender, packageId, 'thash_baseline', [0n]);

  const thash: Record<string, { gas: Gas; digest: string }> = {};
  for (const v of ['thash_baseline', 'thash_sha2', 'thash_blake2b']) {
    thash[v] = await inspect(client, sender, packageId, v, [iters]);
  }

  const raw: Array<{ len: bigint; base: bigint; sha2: bigint; blake2b: bigint }> = [];
  for (const len of rawLens) {
    const [b, s, k] = [
      await inspect(client, sender, packageId, 'raw_baseline', [rawIters, len]),
      await inspect(client, sender, packageId, 'raw_sha2', [rawIters, len]),
      await inspect(client, sender, packageId, 'raw_blake2b', [rawIters, len]),
    ];
    raw.push({ len, base: b.gas.computationCost, sha2: s.gas.computationCost, blake2b: k.gas.computationCost });
  }

  const c = (v: string) => thash[v].gas.computationCost;
  const fixed = empty.gas.computationCost;
  const sha2 = c('thash_sha2');
  const blake = c('thash_blake2b');
  const base = c('thash_baseline');
  const savings = sha2 - blake;

  console.log(`\nRPC ${rpcUrl} · chain ${chain} · protocol ${protocol.protocolVersion} · RGP ${refGasPrice}`);
  console.log(`package ${packageId}\n`);
  console.log(`thash loop × ${iters} (≈ one SLH-DSA-128s verify) — computationCost in nanos`);
  console.log(`  empty call (fixed overhead)   ${fmt(fixed)}`);
  console.log(`  baseline (no hash)            ${fmt(base)}`);
  console.log(`  sha2_256                      ${fmt(sha2)}   hash share ${fmt(sha2 - base)}`);
  console.log(`  blake2b256                    ${fmt(blake)}   hash share ${fmt(blake - base)}`);
  console.log(`  sha2 − blake2b                ${fmt(savings)}   (${pct(savings, sha2)} of the sha2 loop)`);
  console.log(`  sha2 loop vs. measured withdraw (${fmt(withdrawCost)}): ${pct(sha2 - fixed, withdrawCost)}`);
  console.log(`  est. withdraw with blake2b: ${fmt(withdrawCost - savings)}  (${pct(savings, withdrawCost)} saved)\n`);

  console.log(`raw hash × ${rawIters} — computationCost in nanos`);
  console.log('  len B   baseline        sha2_256        blake2b256      sha2−base       blake−base');
  for (const r of raw) {
    console.log(
      `  ${r.len.toString().padEnd(6)}  ${fmt(r.base).padEnd(14)}  ${fmt(r.sha2).padEnd(14)}  ${fmt(r.blake2b).padEnd(14)}  ${fmt(r.sha2 - r.base).padEnd(14)}  ${fmt(r.blake2b - r.base)}`,
    );
  }
  console.log(
    '\nNote: computation gas is charged in buckets; differences smaller than one bucket ' +
      'can show as 0. Raise BENCH_ITERS / BENCH_RAW_ITERS if values look identical.\n',
  );

  const report = {
    date: new Date().toISOString(),
    rpcUrl,
    chainIdentifier: chain,
    protocolVersion: String(protocol.protocolVersion ?? ''),
    referenceGasPrice: String(refGasPrice),
    packageId,
    thashIterations: iters.toString(),
    computationCost: {
      emptyCall: fixed.toString(),
      thashBaseline: base.toString(),
      thashSha2: sha2.toString(),
      thashBlake2b: blake.toString(),
      sha2MinusBlake2b: savings.toString(),
    },
    finalDigests: Object.fromEntries(Object.entries(thash).map(([k, v]) => [k, v.digest])),
    raw: raw.map((r) => ({
      len: r.len.toString(),
      iterations: rawIters.toString(),
      baseline: r.base.toString(),
      sha2: r.sha2.toString(),
      blake2b: r.blake2b.toString(),
    })),
  };
  console.log(JSON.stringify(report, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
