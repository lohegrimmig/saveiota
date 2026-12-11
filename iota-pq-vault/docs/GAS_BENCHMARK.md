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

## Verifier swap: fips205-move (localnet, 2026-12-11)

The in-house SLH-DSA verifier was replaced by vendored [fips205-move](../move/sources/fips205/VENDORED.md).
Measured end-to-end on a fresh **localnet** (`iota-localnet` 1.38.1-rc, reference gas price 1000):
publish → `create_vault` (shared) → `deposit` → `withdraw` sent from a **different** gas wallet → replay rejected.

| | Old verifier (testnet, above) | fips205-move (localnet) |
|---|---|---|
| Withdraw **computationCost** | `2576000000` (~2.576 IOTA) | `176000000` (**~0.176 IOTA**) |
| Withdraw netGas | `2576980400` | `173058800` |
| Publish netGas | `74248800` | `201291600` (12 modules incl. SHA2-128f) |

Move unit-test gas units (`iota move test -s csv`, `withdraw_success_with_hybrid_auth`): **2,546,296 → 181,559** (~14×).

### Testnet dry-run (2026-12-11)

`npm run benchmark:withdraw-gas:keystore` against the published 0.2.0 package. Dry-run only (vault nonce unchanged).

| Field | Value |
|--------|--------|
| Date (UTC) | 2026-12-11 |
| Protocol version | **42** |
| Package ID | `0xd23994734585396ec2e5786a76e5ba25ae342c1caa9db3b5c71294fd3289acfb` |
| Vault object ID | `0x6269bfc4ce84ab3408963c5cd14caa657117cb7f17cd4ec865952459c6129c26` (shared) |
| `iota` CLI version | `iota 1.38.1-rc-a02c80c2f8c2` |
| **computationCost** | `179000000` (~0.179 IOTA) |
| storageCost | `5023600` |
| storageRebate | `4043200` |
| **netGas** | `179980400` (~0.180 IOTA) |

## Notes

- **V1 vaults** (no `chain_id` on object) cannot be used; create a new vault with updated `create_vault` (4th arg: 32-byte chain id).
- Align publish CLI with `Move.toml` `rev = "testnet"` (IOTA **v1.38+** / protocol **42** on current testnet).
- Compare dry-run vs executed `computationCost`; they should be close for the same bytecode.