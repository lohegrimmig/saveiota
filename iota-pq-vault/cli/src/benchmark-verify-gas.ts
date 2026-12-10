#!/usr/bin/env node
/**
 * Compare on-chain gas of `slh_dsa_sha2_128s::verify` between two published
 * packages (e.g. before / after the gas optimization) via devInspect.
 * Read-only: no keys, no signing, no gas spent.
 *
 * A deterministic SLH-DSA-SHA2-128s key/signature is generated locally with
 * @noble/post-quantum (same seed as cross-verify.ts). Each package must return
 * `true` for the valid signature and `false` for a tampered one.
 *
 * Env:
 *   IOTA_PQ_VAULT_PACKAGE_ID_NEW  (required) package with the optimized verifier
 *   IOTA_PQ_VAULT_PACKAGE_ID_OLD  (optional) package with the previous verifier
 *                                 (default: package from docs/GAS_BENCHMARK.md)
 *   IOTA_RPC_URL, BENCH_SENDER    (optional)
 */
import { slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js';
import { IotaClient } from '@iota/iota-sdk/client';
import { Transaction } from '@iota/iota-sdk/transactions';
import { iotaClientUrl, requireEnv } from './env.js';

const DEFAULT_OLD = '0x0114ab53c95bc8b147b6fe5f756e85ff20febf08c47a92bd2616554c05017279';

type Result = { computationCost: bigint; accepted: boolean; rejectsTampered: boolean };

function computationCost(effects: unknown): bigint {
  const e = effects as { gasUsed?: { computationCost?: string }; V1?: { gasUsed?: { computationCost?: string } } };
  const g = e?.V1?.gasUsed ?? e?.gasUsed;
  if (!g) throw new Error('Missing effects.gasUsed');
  return BigInt(g.computationCost ?? 0);
}

async function callVerify(
  client: IotaClient,
  sender: string,
  packageId: string,
  pk: Uint8Array,
  msg: Uint8Array,
  sig: Uint8Array,
): Promise<{ cost: bigint; ok: boolean }> {
  const tx = new Transaction();
  tx.moveCall({
    target: `${packageId}::slh_dsa_sha2_128s::verify`,
    arguments: [tx.pure.vector('u8', [...pk]), tx.pure.vector('u8', [...msg]), tx.pure.vector('u8', [...sig])],
  });
  const res = await client.devInspectTransactionBlock({ sender, transactionBlock: tx });
  if (res.error) throw new Error(`verify on ${packageId} failed: ${res.error}`);
  const ret = res.results?.[0]?.returnValues?.[0]?.[0] as number[] | undefined;
  return { cost: computationCost(res.effects), ok: ret?.[0] === 1 };
}

async function measure(client: IotaClient, sender: string, packageId: string, pk: Uint8Array, msg: Uint8Array, sig: Uint8Array): Promise<Result> {
  const valid = await callVerify(client, sender, packageId, pk, msg, sig);
  const tampered = sig.slice();
  tampered[100] ^= 0x01;
  const bad = await callVerify(client, sender, packageId, pk, msg, tampered);
  return { computationCost: valid.cost, accepted: valid.ok, rejectsTampered: !bad.ok };
}

const fmt = (n: bigint) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '_');

async function main() {
  const newPkg = requireEnv('IOTA_PQ_VAULT_PACKAGE_ID_NEW');
  const oldPkg = process.env.IOTA_PQ_VAULT_PACKAGE_ID_OLD ?? DEFAULT_OLD;
  const sender = process.env.BENCH_SENDER ?? `0x${'0'.repeat(63)}1`;
  const rpcUrl = iotaClientUrl();
  const client = new IotaClient({ url: rpcUrl });

  const seed = new Uint8Array(48);
  for (let i = 0; i < seed.length; i++) seed[i] = (i * 7 + 11) & 0xff;
  const kp = slh_dsa_sha2_128s.keygen(seed);
  // Typical V2 withdraw payload size (domain + vault id + recipient + amount + nonce + chain id).
  const msg = new TextEncoder().encode('IOTA_PQ_VAULT_WITHDRAW_V2 benchmark payload ......................................');
  const sig = slh_dsa_sha2_128s.sign(msg, kp.secretKey, { extraEntropy: false });

  const [chain, protocol] = await Promise.all([client.getChainIdentifier(), client.getProtocolConfig()]);
  console.log(`\nRPC ${rpcUrl} · chain ${chain} · protocol ${protocol.protocolVersion}\n`);

  let oldRes: Result | undefined;
  try {
    oldRes = await measure(client, sender, oldPkg, kp.publicKey, msg, sig);
  } catch (e) {
    console.error(`old package not usable (${(e as Error).message}); set IOTA_PQ_VAULT_PACKAGE_ID_OLD`);
  }
  const newRes = await measure(client, sender, newPkg, kp.publicKey, msg, sig);

  const row = (name: string, pkg: string, r?: Result) =>
    console.log(
      `  ${name}  ${pkg.slice(0, 10)}…  ${r ? fmt(r.computationCost).padEnd(16) : 'n/a'.padEnd(16)}  valid=${r?.accepted ?? '?'}  tampered-rejected=${r?.rejectsTampered ?? '?'}`,
    );
  console.log('verify(pk, msg, sig) — computationCost in nanos');
  row('old', oldPkg, oldRes);
  row('new', newPkg, newRes);
  if (oldRes) {
    const saved = oldRes.computationCost - newRes.computationCost;
    const p = ((Number(saved) / Number(oldRes.computationCost)) * 100).toFixed(1);
    console.log(`  saved per verify: ${fmt(saved)} (${p} %)\n`);
  }

  const report = {
    date: new Date().toISOString(),
    rpcUrl,
    chainIdentifier: chain,
    protocolVersion: String(protocol.protocolVersion ?? ''),
    old: oldRes && { packageId: oldPkg, ...oldRes, computationCost: oldRes.computationCost.toString() },
    new: { packageId: newPkg, ...newRes, computationCost: newRes.computationCost.toString() },
  };
  console.log(JSON.stringify(report, null, 2));

  const failed = !newRes.accepted || !newRes.rejectsTampered || (oldRes && (!oldRes.accepted || !oldRes.rejectsTampered));
  if (failed) {
    console.error('ERROR: a verifier accepted a tampered signature or rejected the valid one.');
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
