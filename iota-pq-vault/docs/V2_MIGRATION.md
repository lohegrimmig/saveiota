# Migration V1 → V2 (PQ-Vault)

**V2** adds `PQVault.chain_id` and `*_V2` signing payloads. **V1 vault objects cannot be upgraded in place** (Move object layout is fixed at `create_vault`).

### V1 drain (backward compatibility)

The **original testnet package** (`0x754fdf30…`) and its vault objects remain on-chain. CLI/UI detect layout from the vault object:

| Vault object | Signing | Move `package` target |
|--------------|---------|------------------------|
| no `chain_id` field | `IOTA_PQ_VAULT_*_V1` (no chain bytes) | package id embedded in object type |
| has `chain_id` | `*_V2` + 32-byte chain id | same rule |

Refresh vault in the UI to auto-fill **Package ID** from the object type before withdraw/stake.

**Publish calendar:** see [VAULT_RELEASE_REGISTRY.md](./VAULT_RELEASE_REGISTRY.md) — users pick the approximate publish era so 3–10 year old vaults still map to the right package/signer.

**Future upgrades:** prefer **new entry points** (`withdraw_v2`) or an explicit **`migrate_v1_to_v2`** that creates a new vault and moves balance; do not assume an in-place struct field can be added to live objects.

## Steps

1. **Toolchain:** IOTA CLI **v1.38.1-rc+**, `cd cli && npm ci && npm run check:toolchain` (protocol ≥ 42 after epoch 752).
2. **Publish** core package from `move/` (pinned `Move.toml`):
   ```bash
   cd iota-pq-vault/move
   iota move build
   iota client publish --gas-budget 500000000
   ```
   Record new **Package ID**.

   **IOTA CLI v1.38+:** add `grpc: "https://grpc.testnet.iota.cafe:443"` to the `testnet` entry in `~/.iota/iota_config/client.yaml` (publish uses gRPC).  
   **Windows (EPERM on Move.lock):** use `cd cli && npm run move:publish:testnet` — see [WINDOWS_MOVE_PUBLISH.md](./WINDOWS_MOVE_PUBLISH.md). Keep `move/Move.lock` in git; do not delete it to unblock publish.

   **Current testnet V2 package (2025-12-09):** `0x0114ab53c95bc8b147b6fe5f756e85ff20febf08c47a92bd2616554c05017279`.
3. **Create vault** (UI step 3 or `npm run deploy-vault`) — `chain_id` is passed automatically.
4. **Fund** via deposit; update UI fields: Package ID, Vault object ID.
5. **Retire** old V1 vault ID (read-only or abandon on testnet).
6. **Benchmark:** `npm run benchmark:withdraw-gas:keystore` → fill `docs/GAS_BENCHMARK.md`.
7. **Reviewer code freeze (not an audit):** git tag e.g. `audit-baseline-YYYY-MM-DD` on the commit + published package ID in `AUDIT_BRIEF_FOR_FIRMS.md` — marks scope for external review; does **not** mean a security audit was completed.

## Verify

| Check | Command / UI |
|--------|----------------|
| Move tests | `npm run move:test` |
| Cross-verify | `npm run cross-verify` |
| Vault has `chain_id` | UI refresh vault — no “V1 deprecated” log |
| Signing | Withdraw tiny amount |

See also [TESTNET_v1.38.1-rc_PREP.md](./TESTNET_v1.38.1-rc_PREP.md).