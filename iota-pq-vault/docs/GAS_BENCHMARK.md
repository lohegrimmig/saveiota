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
| Date (UTC) | _fill after run_ |
| RPC | e.g. `https://api.testnet.iota.cafe` |
| Protocol version | from JSON `protocolVersion` |
| Chain id (short RPC) | e.g. `2304aa97` |
| Package ID | published V2 bytecode |
| Vault object ID | must expose `chain_id` field (new vault after V2 deploy) |
| Withdraw amount (nanos) | |
| `iota` CLI version | `iota --version` |
| **computationCost** | SLH verify dominates |
| storageCost | |
| storageRebate | |
| **netGas** | computation + storage − rebate |
| Tx digest | if `BENCHMARK_EXECUTE=1` |

## Notes

- **V1 vaults** (no `chain_id` on object) cannot be used; create a new vault with updated `create_vault` (4th arg: 32-byte chain id).
- Align publish CLI with `Move.toml` `rev = "testnet"` (IOTA **v1.38+** / protocol **42** on current testnet).
- Compare dry-run vs executed `computationCost`; they should be close for the same bytecode.