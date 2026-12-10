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

# Hash gas benchmark: `sha2_256` vs `blake2b256` and bytecode overhead

Two questions:

1. Would switching the SLH-DSA tweakable hash from SHA-256 to IOTA's native BLAKE2b-256 make a hybrid withdraw significantly cheaper? (Round 1: **no, ~1 %**.)
2. How much of the verify cost is Move bytecode around the hash, and how much do FIPS 205-compliant optimizations save? (Round 2.)

Package: [`move/hash_bench`](../move/hash_bench), a **standalone** package that is not part of the audited `iota_pq_vault`.

Every `thash_*` function replays the hot loop of `slh_dsa_sha2_128s::chain`. It runs `chains` chains of 15 steps. Each step builds a 102-byte input `prefix ‖ adrs ‖ tmp`, hashes it and truncates the result to 16 bytes. `chains = 140` gives 2,100 thash calls, about one SLH-DSA-SHA2-128s verify.

| Function | What it measures |
|----------|------------------|
| `thash_baseline` | Same loop, hash replaced by a 32-byte constant: bytecode overhead only |
| `thash_sha2` | Current verifier pattern |
| `thash_sha2_unrolled` | + truncation as 16 straight-line `pop_back` (no loop counter) |
| `thash_sha2_opt` | + `prefix ‖ adrs` built once per chain; per step only ADRS byte 21 written |
| `thash_blake2b` / `thash_blake2b_opt` | Current / optimized pattern with BLAKE2b-256 |
| `raw_sha2 / raw_blake2b / raw_baseline(n, len)` | Plain hashing of a `len`-byte input |

A unit test (`optimized_variants_match_reference`) checks that all SHA-256 variants return byte-identical results.

## Run

```bash
cd cli
npm run hash-bench:test       # local: known-answer + equality tests, `--statistics` gas table
npm run hash-bench:publish    # testnet publish, prints IOTA_HASH_BENCH_PACKAGE_ID
IOTA_HASH_BENCH_PACKAGE_ID=0x… npm run benchmark:hash-gas
```

`benchmark:hash-gas` uses **devInspect**: no keys, no gas spent. Options: `BENCH_CHAINS`, `BENCH_SCALING`, `BENCH_RAW_ITERS`, `BENCH_RAW_LENS`, `IOTA_RPC_URL`.

Local `--statistics` "Gas Used" equals devInspect `computationCost` / reference gas price (1000). Both reflect the same metering.

## Round 1 results (2026-12-09)

| Field | Value |
|-------|-------|
| RPC | `https://api.testnet.iota.cafe` |
| Protocol version | **42** |
| `iota` CLI version | `iota 1.38.1-rc-a02c80c2f8c2` |
| Package ID | `0x4c195dc1253fef33cf4367900c361f0c310787e40c86c0f364d9348c8476e385` |
| Publish tx digest | `5QkKnFS62iYY9gPfLBbHpUWh6vBq914pQGfiKe7w1ZFy` |
| thash baseline × 2099 (`computationCost`) | `2662000000` — **invalid, see note** |
| thash sha2_256 × 2099 (`computationCost`) | `1874000000` |
| thash blake2b256 × 2099 (`computationCost`) | `1848000000` |
| Savings per verify (sha2 − blake2b) | `26000000` (~1.0 % of measured withdraw `computationCost` 2576000000) |

Local `iota move test --statistics` (gas units; × 1000 = devInspect nanos):

| Test | Gas used |
|------|----------|
| `bench_thash_baseline_one_verify` (2099 steps) | 2661732 |
| `bench_thash_sha2_one_verify` (2099 steps) | 1873706 |
| `bench_thash_blake2b_one_verify` (2099 steps) | 1847931 |
| `bench_raw_baseline_624b` (100 iterations) | 178 |
| `bench_raw_blake2b_624b` (100 iterations) | 314 |
| `bench_raw_sha2_624b` (100 iterations) | 315 |

**Note on the round 1 baseline:** It was more expensive than the hashing variants. That was **not** gas bucketing: local unit-test gas shows the same ordering. The round 1 baseline removed 70 bytes per step with individual `pop_back` calls in a loop. Those ~147,000 extra instructions cost more than 2,099 native SHA-256 calls. Round 2 replaces it with a constant digest.

Round 1 still shows the main points:

- BLAKE2b instead of SHA-256 saves **~1.4 %** of the loop and **~1 %** of a withdraw. That is not worth giving up FIPS 205 compliance.
- Native hashing is cheap: 100 SHA-256 calls over 624 B cost ~137 gas units locally. The cost of the verifier is dominated by **Move bytecode** (loops, `pop_back`, `borrow_mut`, vector copies).
- The thash loop costs ~893 units per step, while a raw hash step costs ~3. That gap is far larger than the instruction count difference, which suggests that per-instruction pricing rises with the number of instructions executed in a transaction. The round 2 scaling series checks this.

## Round 2 results

| Field | Value |
|-------|-------|
| Date (UTC) | 2026-12-09 |
| Protocol version | 42 |
| Package ID | `0xa77f06f57c30217e325be5288834a1c1f66c8450277368a7b5599955c2aaaee7` |
| Publish tx digest | `2G3yPRDjXqcaHVTSvn6YrrJu3jpNrAk2esi579AWQ3K3` |
| thash_baseline × 2100 (`computationCost`) | `1844000000` |
| thash_sha2 × 2100 (`computationCost`) | `1880000000` |
| thash_sha2_unrolled × 2100 (`computationCost`) | `1676000000` |
| thash_sha2_opt × 2100 (`computationCost`) | `923000000` |
| thash_blake2b × 2100 (`computationCost`) | `1854000000` |
| thash_blake2b_opt × 2100 (`computationCost`) | `897000000` |
| Scaling (cost per hash at 150 / 525 / 1050 / 2100 / 4200 hashes) | `193333` / `720000` / `834285` / `895238` / `925714` |

### Local `iota move test --statistics` (140 chains × 15 steps)

| Test | Gas used |
|------|----------|
| `bench_thash_baseline_one_verify` | 1843139 |
| `bench_thash_sha2_one_verify` | 1879349 |
| `bench_thash_sha2_unrolled_one_verify` | 1675515 |
| `bench_thash_sha2_opt_one_verify` | 922574 |
| `bench_thash_blake2b_one_verify` | 1853561 |
| `bench_thash_blake2b_opt_one_verify` | 896787 |
| `bench_raw_baseline_624b` (100 iterations) | 178 |
| `bench_raw_blake2b_624b` (100 iterations) | 314 |
| `bench_raw_sha2_624b` (100 iterations) | 315 |

---

# Round 3: optimized verifier (`slh_dsa_sha2_128s.move`)

The findings from `hash_bench` were applied to the production verifier. The output is byte-identical, still FIPS 205 / SHA-256.

| Change | Why |
|--------|-----|
| ADRS_c lives inside one 86-byte buffer `pa = pk_seed ‖ 0^48 ‖ ADRS_c`; setters write at fixed offsets | Each thash is one copy + one append instead of copy + 2 appends |
| WOTS+ chains write only the low byte of the hash address | Chain positions are < 16; upper bytes are zeroed once per WOTS+ |
| No signature slices: all functions read `sig` at an offset, 16-byte pieces via loop-free `take16` | Removes ~20,000 per-byte loop iterations (`slice`, `append_slice`) per verify |
| SHA-256 truncation as 16 straight-line pops | No loop counter per hash |
| `concat*` per-byte loops replaced with `append`; `bytes_eq` with `==` | Fewer instructions in H_msg and the final comparison |

**Correctness safeguards**

- `tests/slh_dsa_reference.move`: frozen, test-only copy of the previous verifier.
- `tests/slh_dsa_differential_tests.move`: old and new verifier must produce byte-identical FORS and hypertree roots for valid signatures (noble vector + all vault vectors) and for signatures mutated in R, the message, every FORS region and the WOTS+ / auth-path regions of all 7 hypertree layers.
- Existing tests (`slh_dsa_verifier_tests`, `pq_vault_tests`) unchanged.

**Measure**

```bash
cd cli
npm run move:test
npm run move:publish:testnet          # new package with optimized verifier
IOTA_PQ_VAULT_PACKAGE_ID_NEW=0x… npm run benchmark:verify-gas
# optional: IOTA_PQ_VAULT_PACKAGE_ID_OLD=0x… (default: package from the withdraw benchmark above)
```

`benchmark:verify-gas` calls `slh_dsa_sha2_128s::verify` directly via devInspect on both packages (no vault, keys or gas needed). It checks that both accept a valid noble signature and reject a tampered one.

## Round 3 results

| Field | Value |
|-------|-------|
| Date (UTC) | 2026-12-10 |
| Protocol version | 42 |
| Old package | `0x0114ab53c95bc8b147b6fe5f756e85ff20febf08c47a92bd2616554c05017279` |
| New package | `0x033ad9d4aa5feeb5da0b01c5c5c2f210daabc74ff3faf9317f8fceb267e42d5e` |
| Publish tx digest (new) | `BtkpEk2KZPQzz9eoiRs3xG3hU4jbfucdK1xmPF8qk5do` |
| verify, old (`computationCost`) | `2501000000` |
| verify, new (`computationCost`) | `1075000000` |
| Saved per verify | `1426000000` |
