# Withdraw gas benchmark (audit appendix)

Measure hybrid **`withdraw`** gas on **IOTA Rebased testnet** after publishing the **V2** package (payload domains `*_V2`, `PQVault.chain_id`).

## Run

```bash
cd cli
npm ci
# Env: IOTA_PQ_VAULT_ID, IOTA_PQ_VAULT_PACKAGE_ID, RECIPIENT_ADDRESS, vault mnemonic + gas key
npm run benchmark:withdraw-gas
# Optional live tx (consumes nonce): BENCHMARK_EXECUTE=1 npm run benchmark:withdraw-gas
```

`npm run benchmark:withdraw-gas` defaults to **dry-run** (signatures valid for current nonce; no state change).

## Record in audit brief

| Field | Value |
|--------|--------|
| Date (UTC) | 2025-12-09 (executed tx) |
| RPC | `https://api.testnet.iota.cafe:443` |
| Protocol version | **41** (pre–epoch 752; CLI 1.38.1-rc warns until network is 42) |
| Chain id (short RPC) | `2304aa97` |
| Package ID | `0x0114ab53c95bc8b147b6fe5f756e85ff20febf08c47a92bd2616554c05017279` |
| Vault object ID | `0xabc10ba89c930a8f008b771e6e8ee4b4c3c890e600766450508181b061b8fbbe` (on-chain `chain_id`) |
| Withdraw amount (nanos) | `1000000` (0.001 IOTA) |
| `iota` CLI version | `iota 1.38.1-rc-a02c80c2f8c2` |
| **computationCost** | `2576000000` |
| storageCost | `5023600` |
| storageRebate | `4043200` |
| **netGas** | `2576980400` (~2.577 IOTA) |
| Tx digest | `CELkhz7FJj1mPY4qLVCw3HBXstimxEsgB9idxyu5Jrj8` (dry-run gas matched executed) |

**Publish (same day):** digest `4jAkB78kzEKHDp5RVH84QnAE8s7rDmvk1sQcS4HEAfA2` · publish net gas ≈ `74248800` nanos (~0.074 IOTA).

## Notes

- **V1 vaults** (no `chain_id` on object) cannot be used; create a new vault with updated `create_vault` (4th arg: 32-byte chain id).
- Align publish CLI with `Move.toml` `rev = "testnet"` (IOTA **v1.38+** / protocol **42** on current testnet).
- Compare dry-run vs executed `computationCost`; they should be close for the same bytecode.
---

# Hash gas benchmark: `sha2_256` vs `blake2b256`

Answers the question of whether switching the SLH-DSA tweakable hash from SHA-256 to IOTA's native BLAKE2b-256 would make a hybrid withdraw significantly cheaper.

Package: [`move/hash_bench`](../move/hash_bench), a **standalone** package that is not part of the audited `iota_pq_vault`.

| Function | What it measures |
|----------|------------------|
| `thash_sha2(n)` | Replays the verifier hot loop (`slh_dsa_sha2_128s::chain`): 102-byte input `prefix ‖ adrs ‖ tmp`, truncate to 16 bytes |
| `thash_blake2b(n)` | Same loop, hash swapped for `iota::hash::blake2b256` |
| `thash_baseline(n)` | Same loop **without** hashing: buffer-building overhead only |
| `raw_sha2 / raw_blake2b / raw_baseline(n, len)` | Plain hashing of a `len`-byte input (32 / 102 / 224 / 624 B) |

`n = 2099` corresponds to the number of `thash` calls in one SLH-DSA-SHA2-128s verify.

## Run

```bash
cd cli
npm run hash-bench:test       # local: known-answer tests + `--statistics` gas table
npm run hash-bench:publish    # testnet publish (~0.0x IOTA), prints IOTA_HASH_BENCH_PACKAGE_ID
IOTA_HASH_BENCH_PACKAGE_ID=0x… npm run benchmark:hash-gas
```

`benchmark:hash-gas` uses **devInspect**: it needs no signature or keys and spends no gas. Options: `BENCH_ITERS`, `BENCH_RAW_ITERS`, `BENCH_RAW_LENS`, `IOTA_RPC_URL`.

## How to read the result

- `sha2 − blake2b` estimates the savings **per verify** from switching hashes.
- `thash_X − baseline` is the share of the native hash itself. If `baseline` dominates, the cost lies in vector/buffer handling in Move, and switching the hash barely helps.
- Computation gas is charged in buckets. If values look identical, raise the iteration count.
- **Caveat:** BLAKE2b would no longer be FIPS 205 (only SHA2/SHAKE are standardized). Cross-verification against `@noble/post-quantum` and the "NIST-compliant" claim would be lost.

## Results

| Field | Value |
|-------|-------|
| Date (UTC) | 2026-12-09 |
| RPC | `https://api.testnet.iota.cafe` |
| Protocol version | **42** |
| `iota` CLI version | `iota 1.38.1-rc-a02c80c2f8c2` |
| Package ID | `0x4c195dc1253fef33cf4367900c361f0c310787e40c86c0f364d9348c8476e385` |
| Publish tx digest | `5QkKnFS62iYY9gPfLBbHpUWh6vBq914pQGfiKe7w1ZFy` |
| thash baseline × 2099 (`computationCost`) | `2662000000` |
| thash sha2_256 × 2099 (`computationCost`) | `1874000000` |
| thash blake2b256 × 2099 (`computationCost`) | `1848000000` |
| Savings per verify (sha2 − blake2b) | `26000000` (~1.0 % of measured withdraw `computationCost` 2576000000) |

Values from `npm run benchmark:hash-gas` (devInspect). Gas is bucketed; `thash` rows above are not directly comparable to local `--statistics` unit-test gas (see table below).

### Local `iota move test --statistics` (one `thash` iteration)

| Test | Gas used |
|------|----------|
| `bench_thash_baseline_one_verify` | 2661732 |
| `bench_thash_sha2_one_verify` | 1873706 |
| `bench_thash_blake2b_one_verify` | 1847931 |
| `bench_raw_baseline_624b` | 178 |
| `bench_raw_blake2b_624b` | 314 |
| `bench_raw_sha2_624b` | 315 |
