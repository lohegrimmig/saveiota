# Migration V1 → V2 (PQ-Vault)

**V2** adds `PQVault.chain_id` and `*_V2` signing payloads. **V1 vaults cannot be upgraded in place.**

## Steps

1. **Toolchain:** IOTA CLI **v1.38.1-rc+**, `cd cli && npm ci && npm run check:toolchain` (protocol ≥ 42 after epoch 752).
2. **Publish** core package from `move/` (pinned `Move.toml`):
   ```bash
   cd iota-pq-vault/move
   iota move build
   iota client publish --gas-budget 500000000
   ```
   Record new **Package ID**.
3. **Create vault** (UI step 3 or `npm run deploy-vault`) — `chain_id` is passed automatically.
4. **Fund** via deposit; update UI fields: Package ID, Vault object ID.
5. **Retire** old V1 vault ID (read-only or abandon on testnet).
6. **Benchmark:** `npm run benchmark:withdraw-gas:keystore` → fill `docs/GAS_BENCHMARK.md`.
7. **Audit freeze:** git tag e.g. `audit-baseline-YYYY-MM-DD` on the commit + published package ID in `AUDIT_BRIEF_FOR_FIRMS.md`.

## Verify

| Check | Command / UI |
|--------|----------------|
| Move tests | `npm run move:test` |
| Cross-verify | `npm run cross-verify` |
| Vault has `chain_id` | UI refresh vault — no “V1 deprecated” log |
| Signing | Withdraw tiny amount |

See also [TESTNET_v1.38.1-rc_PREP.md](./TESTNET_v1.38.1-rc_PREP.md).