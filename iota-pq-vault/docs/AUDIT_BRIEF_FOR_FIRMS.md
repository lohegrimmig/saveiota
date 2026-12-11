# Audit brief (copy-paste for firms) — iota-pq-vault

**Repository:** https://github.com/lohegrimmig/saveiota (package `iota-pq-vault/`)  
**Type:** Hybrid **post-quantum cold-storage vault** on **IOTA Rebased (MoveVM)** — **not** a generic SafeStep/escrow contract.  
**Status:** Testnet PoC, experimental, **unaudited** (no third-party security review completed).  
**Code freeze for reviewers:** git tag `audit-baseline-2025-12-09` marks a fixed commit + on-chain package IDs for scope alignment — **not** evidence that an audit was performed or passed.

---

## 1. Move modules in scope (first-party)

| Module | File | Role |
|--------|------|------|
| `iota_pq_vault::pq_vault` | `move/sources/pq_vault.move` | `PQVault<T>` object, deposit, hybrid-auth withdraw/stake/unstake, `rotate_keys`, staking via `iota_system` |
| `fips205::*` (vendored) | `move/sources/fips205/` | [fips205-move](https://github.com/alexsporn/fips205-move) @ `29cd503`, unmodified, Apache-2.0 — pure-Move SLH-DSA (SHA2-128s/128f) verification; ships its own NIST ACVP tests. `pq_vault` calls `fips205::slh_dsa_sha2_128s::verify`. See `VENDORED.md`. |

**Not in repo / out of scope:** `escrow.move`, `safestep.move`, `authenticator.move`, Smart Accounts, Pyth, sponsor wrappers.

**Move tests (supporting evidence):** `move/tests/pq_vault_tests.move`, `slh_dsa_verifier_tests.move`, vector fixtures in `vault_test_vectors.move`, `slh_dsa_test_vectors.move`.

**Framework deps (trusted, not custom):** `Iota`, `IotaSystem` pinned to `git rev = "testnet"` in `move/Move.toml` — uses `iota::ed25519`, `iota::balance`, `iota::coin`, `iota_system` staking APIs.

---

## 2. Size & cryptography

**Physical lines (approx., first-party production Move):**

- `pq_vault.move` — **~450** LOC  
- `sources/fips205/` (vendored, non-test) — **~1,200** LOC across 11 modules  
- **~1,690** LOC Move production total  

**Rough nSLOC (est.):** **~1,000–1,200** nSLOC production Move (vendored SLH verifier dominates; only ~480 LOC are first-party).

**Off-chain signing / alignment (recommended crypto audit companion):**

- `cli/src/keys.ts`, `payloads.ts`, `cross-verify.ts` — hybrid signing, domain-separated payloads, TS↔Move byte equality  
- `cli/src/slh-dsa-128s-ref.ts` — reference SLH (Noble); cross-checked against Move vectors  
- `cli/src/vault-keystore.ts` — Scrypt + XChaCha20-Poly1305 for `.pqvault` (local only)

**Optional / separate engagement (operational security, not core invariant):**

- `cli/ui/*`, `cli/scripts/ui-bridge.ts` — localhost UI, RPC allowlist, CLI gas bridge  

**Custom cryptographic verification on-chain:**

- **Ed25519:** `iota::ed25519::ed25519_verify` (framework native) on canonical payloads  
- **SLH-DSA-SHA2-128s:** **custom** full verifier in Move (`slh_dsa_sha2_128s`) — **primary audit hotspot**  
- **Hybrid policy:** both signatures required + monotonic **nonce** per vault for withdraw/stake/unstake/rotate  
- **Payload domains (V2):** `IOTA_PQ_VAULT_V2`, `IOTA_PQ_VAULT_STAKE_V2`, `IOTA_PQ_VAULT_UNSTAKE_V2`, `IOTA_PQ_VAULT_ROTATE_V2` — each canonical payload is `tag || chain_id[32] || …fields… || bcs(nonce)` (see `payloads.ts` / `pq_vault.move`)
- **Chain binding:** `PQVault.chain_id` (32-byte genesis checkpoint digest) is set at `create_vault` and used for all signing payloads; off-chain signing loads it from the vault object and cross-checks RPC (`cli/src/vault-chain-id.ts`, `chain-id.ts`). V1 payloads/vaults are **obsolete**.

---

## 3. External dependencies & integrations

| Category | Used? | Notes |
|----------|-------|--------|
| **Oracles (Pyth, etc.)** | No | — |
| **Sponsored / meta transactions** | No | User/CLI pays gas normally |
| **On-chain multi-sig** | No | Hybrid **dual** sig (Ed25519 + SLH) in **application** layer |
| **Custom token standard** | No | `0x2::iota::IOTA` only (`Coin<IOTA>` / balance in vault) |
| **Third-party Move packages** | Framework only | `Iota`, `IotaSystem` @ testnet git pin |
| **Staking** | Yes | `iota_system` non-entry helpers; `StakedIota` in `ObjectTable` |
| **CLI / TS** | `@iota/iota-sdk`, `@noble/curves`, `@noble/post-quantum`, `@scure/bip39` | Off-chain key derivation & signing |
| **IOTA v1.38 Smart Accounts / builtin authenticators** | **Not integrated** | Planned as **separate update pack** — [SMART_ACCOUNTS_UPDATE_PACK.md](./SMART_ACCOUNTS_UPDATE_PACK.md) (out of baseline audit scope) |

**Trust model summary:** Vault object is `has key` only (no `public_transfer`) and, since V2.1, a **shared object** — the transaction sender has no authority. Deposits are **unauthenticated**. Outflows require **hybrid** signatures. Gas wallet is **orthogonal** (pays fees; separate from vault keys).

---

## Suggested audit focus (attack surface)

1. **SLH-DSA Move implementation** — correctness vs FIPS-205, malleability, edge cases, gas DoS.  
2. **Payload + nonce semantics** — replay, domain separation, rotation wiring.  
3. **Staking / balance accounting** — `ObjectTable`, stake/unstake invariants, insufficient balance paths.  
4. **Cross-layer signing** — CLI/TS payload bytes == Move `*_signing_payload` functions.  
5. **(If in scope)** `.pqvault` keystore + local UI/bridge — secondary to on-chain fund safety.

**Detailed scope:** `docs/AUDIT_SCOPE.md`.

---

## Withdraw gas benchmark (fill before auditor handoff)

Run `cd cli && npm run benchmark:withdraw-gas` on a **V2 vault** (see `docs/GAS_BENCHMARK.md`). Paste JSON `computationCost` / `netGas` here:

| computationCost | storageCost | storageRebate | netGas | protocolVersion | chain (short) |
|-----------------|-------------|---------------|--------|-----------------|---------------|
| 2576000000 | 5023600 | 4043200 | 2576980400 | 41 | `2304aa97` |

**On-chain baseline (testnet):** package `0x0114ab53…7279` · vault `0xabc10ba8…fbbe` · withdraw tx `CELkhz7FJj1mPY4qLVCw3HBXstimxEsgB9idxyu5Jrj8` (2025-12-09).

---

## English one-liner for RFP

> Audit hybrid PQ vault on IOTA Move: ~1k LOC custom Move (`pq_vault` + in-module SLH-DSA-SHA2-128s verifier), V2 payloads with per-vault chain_id binding, dual-signature withdraw/stake/unstake, no oracles/sponsors/multisig; framework staking only; off-chain TS signing alignment via cross-verify + vault test vectors; withdraw gas benchmark in `docs/GAS_BENCHMARK.md`.