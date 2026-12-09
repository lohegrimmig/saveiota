#!/usr/bin/env node
/**
 * Gas benchmark for the SLH-DSA thash hot loop in Move on IOTA Rebased.
 *
 * Calls the standalone `hash_bench` package via devInspect (read-only, no signing,
 * no gas spent) and reports computationCost per variant:
 *
 *   thash_baseline       loop without hash → isolates the native hash cost
 *   thash_sha2           current verifier pattern
 *   thash_sha2_unrolled  + unrolled truncation
 *   thash_sha2_opt       + prefix‖adrs once per chain, 1-byte address write
 *   thash_blake2b(_opt)  same with BLAKE2b-256
 *   scaling              thash_sha2 at several sizes → is cost per hash constant?
 *   raw_*                plain hashing of a fixed-size input
 *
 * `chains` × 15 steps; default 140 chains = 2,100 thash ≈ one SLH-DSA-128s verify.
 *
 * Env:
 *   IOTA_HASH_BENCH_PACKAGE_ID  (required; from `npm run hash-bench:publish`)
 *   IOTA_RPC_URL                (optional; default: active iota client env / testnet)
 *   BENCH_SENDER                (optional; any address, devInspect does not sign)
 *   BENCH_CHAINS                (optional; default 140)
 *   BENCH_SCALING               (optional; default "10,35,70,140,280")
 *   BENCH_RAW_ITERS             (optional; default 5000)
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
  const chains = BigInt(process.env.BENCH_CHAINS ?? '140');
  const scaling = (process.env.BENCH_SCALING ?? '10,35,70,140,280').split(',').map((s) => BigInt(s.trim()));
  const rawIters = BigInt(process.env.BENCH_RAW_ITERS ?? '5000');
  const rawLens = (process.env.BENCH_RAW_LENS ?? '32,102,224,624').split(',').map((s) => BigInt(s.trim()));
  const withdrawCost = BigInt(process.env.WITHDRAW_COMPUTATION_COST ?? '2576000000');
  const STEPS = 15n;

  const rpcUrl = iotaClientUrl();
  const client = new IotaClient({ url: rpcUrl });
  const [chain, protocol, refGasPrice] = await Promise.all([
    client.getChainIdentifier(),
    client.getProtocolConfig(),
    client.getReferenceGasPrice(),
  ]);

  const tryInspect = async (fn: string, args: bigint[]) => {
    try {
      return await inspect(client, sender, packageId, fn, args);
    } catch (e) {
      console.error(`  ! ${(e as Error).message}`);
      return undefined;
    }
  };

  const empty = await inspect(client, sender, packageId, 'thash_baseline', [0n]);
  const fixed = empty.gas.computationCost;

  const variants = [
    'thash_baseline',
    'thash_sha2',
    'thash_sha2_unrolled',
    'thash_sha2_opt',
    'thash_blake2b',
    'thash_blake2b_opt',
  ] as const;
  const thash: Record<string, { gas: Gas; digest: string }> = {};
  for (const v of variants) thash[v] = await inspect(client, sender, packageId, v, [chains]);
  const c = (v: string) => thash[v].gas.computationCost;

  const scale: Array<{ chains: bigint; cost?: bigint }> = [];
  for (const n of scaling) {
    const r = await tryInspect('thash_sha2', [n]);
    scale.push({ chains: n, cost: r?.gas.computationCost });
  }

  const raw: Array<{ len: bigint; base?: bigint; sha2?: bigint; blake2b?: bigint }> = [];
  for (const len of rawLens) {
    raw.push({
      len,
      base: (await tryInspect('raw_baseline', [rawIters, len]))?.gas.computationCost,
      sha2: (await tryInspect('raw_sha2', [rawIters, len]))?.gas.computationCost,
      blake2b: (await tryInspect('raw_blake2b', [rawIters, len]))?.gas.computationCost,
    });
  }

  const sha2 = c('thash_sha2');
  const base = c('thash_baseline');
  const hashes = chains * STEPS;
  const o = (v?: bigint) => (v === undefined ? 'error' : fmt(v));

  console.log(`\nRPC ${rpcUrl} · chain ${chain} · protocol ${protocol.protocolVersion} · RGP ${refGasPrice}`);
  console.log(`package ${packageId}\n`);
  console.log(`thash × ${hashes} (${chains} chains × ${STEPS}) — computationCost in nanos`);
  console.log(`  empty call (fixed overhead)  ${fmt(fixed)}`);
  console.log('  variant                computationCost     vs sha2       est. withdraw');
  for (const v of variants) {
    const cost = c(v);
    const delta = cost - sha2;
    const sign = delta > 0n ? '+' : '';
    const est = v === 'thash_baseline' ? '' : fmt(withdrawCost + delta);
    console.log(
      `  ${v.padEnd(21)}  ${fmt(cost).padEnd(18)}  ${(sign + pct(delta, sha2)).padEnd(12)}  ${est}`,
    );
  }
  console.log(`  native SHA-256 share  (sha2 − baseline):   ${fmt(sha2 - base)}  (${pct(sha2 - base, sha2)})`);
  console.log(`  bytecode share        (baseline):          ${fmt(base)}  (${pct(base, sha2)})`);
  console.log(`  sha2 loop vs. measured withdraw (${fmt(withdrawCost)}): ${pct(sha2 - fixed, withdrawCost)}\n`);

  console.log('scaling: thash_sha2 — is the cost per hash constant?');
  console.log('  hashes   computationCost     per hash');
  for (const r of scale) {
    const h = r.chains * STEPS;
    console.log(`  ${h.toString().padEnd(7)}  ${o(r.cost).padEnd(18)}  ${r.cost === undefined ? '' : fmt(r.cost / h)}`);
  }
  console.log('');

  console.log(`raw hash × ${rawIters} — computationCost in nanos`);
  console.log('  len B   baseline        sha2_256        blake2b256');
  for (const r of raw) {
    console.log(`  ${r.len.toString().padEnd(6)}  ${o(r.base).padEnd(14)}  ${o(r.sha2).padEnd(14)}  ${o(r.blake2b)}`);
  }
  console.log(
    '\nNote: computation gas is charged in buckets; differences smaller than one bucket ' +
      'can show as 0.\n',
  );

  const report = {
    date: new Date().toISOString(),
    rpcUrl,
    chainIdentifier: chain,
    protocolVersion: String(protocol.protocolVersion ?? ''),
    referenceGasPrice: String(refGasPrice),
    packageId,
    chains: chains.toString(),
    thashCalls: hashes.toString(),
    computationCost: {
      emptyCall: fixed.toString(),
      ...Object.fromEntries(variants.map((v) => [v, c(v).toString()])),
    },
    digestsMatch: thash.thash_sha2.digest === thash.thash_sha2_unrolled.digest &&
      thash.thash_sha2.digest === thash.thash_sha2_opt.digest &&
      thash.thash_blake2b.digest === thash.thash_blake2b_opt.digest,
    scaling: scale.map((r) => ({ hashes: (r.chains * STEPS).toString(), computationCost: r.cost?.toString() })),
    raw: raw.map((r) => ({
      len: r.len.toString(),
      iterations: rawIters.toString(),
      baseline: r.base?.toString(),
      sha2: r.sha2?.toString(),
      blake2b: r.blake2b?.toString(),
    })),
  };
  console.log(JSON.stringify(report, null, 2));
  if (!report.digestsMatch) {
    console.error('ERROR: optimized variants returned different digests than the reference.');
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
