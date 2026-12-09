# Regression checklist — Testnet protocol 42 (epoch 752)

Use **before and after** IOTA testnet enables **protocol version 42** (release **v1.38.1-rc**).  
**Target window:** protocol active no earlier than **2026-12-09 19:24 UTC** (start of epoch **752**).  
This does **not** require integrating Smart Accounts — only **compatibility** of your **existing** PQ-Vault package and tooling.

Reference: [IOTA v1.38.1-rc (testnet) release notes](https://github.com/iotaledger/iota/releases/tag/v1.38.1-rc).  
**App prep guide:** [TESTNET_v1.38.1-rc_PREP.md](./TESTNET_v1.38.1-rc_PREP.md).

---

## 0. Record baseline (before upgrade)

Recorded **2025-12-09** (protocol **41**, pre–epoch 752). Re-run the same block **after** epoch 752 for post-upgrade comparison.

```text
git rev-parse HEAD          → 55f960b (tag audit-baseline-2025-12-09)
iota --version              → iota 1.38.1-rc-a02c80c2f8c2
node -p "require('./node_modules/@iota/iota-sdk/package.json').version"  (from cli/)
                            → 1.17.0
IOTA_PQ_VAULT_PACKAGE_ID    → 0x0114ab53c95bc8b147b6fe5f756e85ff20febf08c47a92bd2616554c05017279
IOTA_PQ_VAULT_ID (if any)   → 0xabc10ba89c930a8f008b771e6e8ee4b4c3c890e600766450508181b061b8fbbe
```

---

## 1. Upgrade toolchain (testnet-aligned)

1. Install **IOTA CLI** matching **testnet / v1.38.1-rc** (same line as validators).  
2. From repo root:

```bash
cd iota-pq-vault/cli
npm ci
npm run typecheck
```

| Step | Command | Pass criterion |
|------|---------|----------------|
| Move unit tests | `npm run move:test` | `Test result: OK` (11 tests) |
| TS ↔ Move vectors | `npm run cross-verify` | exits 0, no mismatch |

**If `move:test` fails with `protocol_config` / framework errors:** align CLI with `move/Move.toml` (`rev = "testnet"`) or use `npm run move:test` (implicit framework via `move-test.mjs`) per README.

### 1a. Pre–epoch 752 run (2025-12-09 UTC)

| Step | Result |
|------|--------|
| `npm run typecheck` | PASS |
| `npm run move:test` | PASS (11/11) |
| `npm run cross-verify` | PASS |
| `npm run check:v2-ready` | PASS (toolchain exit 2 expected; RPC still on protocol **41**, not 42) |
| `npm run check:toolchain` | WARN — `protocol42Ready: false` until validators ship epoch **752** |

### 1b. Post–epoch 752 (protocol ≥ 42) — **pending network**

Re-run when RPC reports `protocolVersion` **≥ 42** (after **2025-12-09 ~19:24 UTC**):

```bash
cd iota-pq-vault/cli
npm run check:toolchain          # expect protocol42Ready: true
npm run check:v2-ready
```

Record in §0 post-upgrade block:

```text
protocolVersion (RPC)       → __________________  (target: ≥ 42)
check:toolchain exit code     → __________________  (target: 0)
Date/time of post-752 check   → __________________
```

---

## 2. Local UI + bridge (no chain)

Terminal A (repo root):

```bash
npm run ui:start
```

| Check | Expected |
|-------|----------|
| Browser `http://127.0.0.1:5173/` | UI loads; language tabs work |
| Step 2 → **Load gas address from CLI** | Address `0x…` or clear bridge error if CLI missing |
| Bridge | `http://127.0.0.1:39281` only; no listener on `0.0.0.0` |

Terminal B (optional): with bridge mode, trigger a **read-only** refresh of gas balance (confirms RPC + address).

---

## 3. On-chain smoke (**V2 package + new vault**)

Use **small testnet amounts only**. Requires: **IOTA CLI v1.38.1-rc**, republished **V2** `pq_vault` (with `chain_id` field), **new** vault object, CLI keystore with gas, unlocked `.pqvault` or expert mnemonic.

**V1 vaults:** use publish era + legacy V1 payloads (see `VAULT_RELEASE_REGISTRY.md`); **V2 vaults** need the V2 package ID.

```bash
cd iota-pq-vault/cli
npm run check:toolchain   # protocolVersion ≥ 42 after epoch 752
```

### Option A — UI wizard

| # | Action | Pass |
|---|--------|------|
| 1 | Step 1: unlock profile | Status pill **Ready** |
| 2 | Step 2: bridge + RPC `https://api.testnet.iota.cafe:443` | Gas balance loads |
| 3 | Step 3: paste **existing** vault ID | No recreate |
| 4 | **Refresh** vault metrics | Balance/nonce/stakes readable |
| 5 | **Deposit** minimal IOTA | Digest in log; vault balance ↑ |
| 6 | **Withdraw** tiny amount (optional) | Digest OK; PQ wait 10–30 s acceptable |

### Option B — CLI

```bash
cd iota-pq-vault/cli
# set IOTA_PQ_VAULT_* per README / .env.example
npm run deposit
# optional: npm run withdraw
```

| Pass | Fail (investigate) |
|------|---------------------|
| Transaction `digest` returned; explorer shows effects | `VM verification failed`, version mismatch, insufficient gas |
| Vault nonce increments on withdraw/stake | Stuck pending → RPC/epoch lag |

---

## 4. Staking (optional)

| Step | Expected |
|------|----------|
| UI step 4 → **Load validators** | List from `getLatestIotaSystemState` |
| **Stake** ≥ 1 IOTA | Digest OK; staked count ↑ |
| Note **StakedIota** object ID | For later unstake |

---

## 5. Failure playbook

| Symptom | Likely cause | Action |
|---------|--------------|--------|
| All RPC txs fail after epoch 752 | CLI/SDK older than network | Upgrade `iota` + pin `@iota/iota-sdk`; rerun §1–3 |
| Bridge 403 / offline | UI not on allowlisted origin | Use `127.0.0.1:5173`; run `npm run ui:start` |
| PQ withdraw timeout | Heavy verify on testnet | Retry once; check explorer for finality |
| `move test` OK but publish fails | Pinned `Move.toml` vs CLI skew | Same `rev = "testnet"` branch as CLI |

---

## 6. Sign-off

**Pre–epoch 752 smoke (2025-12-09, `audit-baseline-2025-12-09` / `55f960b`):**

```text
Tester: maintainer automated + UI/CLI smoke
Date (UTC): 2025-12-09
CLI: iota 1.38.1-rc-a02c80c2f8c2
SDK: 1.17.0
RPC protocol during test: 41 (epoch 752 not active yet)
V2 package / vault: see §0
Deposit digest (0.1 IOTA test): 8Fby1W1N94ZAfbyfiyzSWMd2ZroWu5equPKfDDxzH7Xq
Withdraw digest (benchmark): CELkhz7FJj1mPY4qLVCw3HBXstimxEsgB9idxyu5Jrj8
Post–epoch 752 re-check: PENDING (fill §1b when protocol ≥ 42)
Notes: Tag = reviewer code freeze only; not a completed security audit.
```

**Audit note:** Baseline recorded in `docs/AUDIT_SCOPE.md`. No Smart Account integration required for protocol-42 sign-off.