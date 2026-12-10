# Audit scope — iota-pq-vault

**Version:** PoC `0.1.0` (testnet only) · **Repo:** [saveiota](https://github.com/lohegrimmig/saveiota)  
**Status:** Experimental, **not** cryptographically audited. Freeze this document + git tag for the review baseline.

---

## English

### Purpose

Non-custodial on-chain vault: **Ed25519 + SLH-DSA-SHA2-128s** hybrid authorization for withdraw / stake / unstake / key rotation; gas paid by a **separate** Ed25519 signer. **IOTA Rebased testnet only.**

### In scope

| Layer | Paths / artifacts | Review focus |
|--------|-------------------|--------------|
| **Move** | `move/sources/pq_vault.move`, `move/sources/slh_dsa_sha2_128s.move`, `move/tests/` | Access control, nonce replay, balance/stake invariants, SLH-DSA verify correctness vs FIPS-205 intent, gas/abort paths |
| **CLI (TypeScript)** | `cli/src/keys.ts`, `payloads.ts`, `chain-id.ts`, `vault-chain-id.ts`, `vault-keystore.ts`, `cross-verify.ts`, `benchmark-withdraw-gas.ts`, ops scripts | **V2** payload + `PQVault.chain_id` alignment, BCS ↔ Move, hybrid signing, withdraw gas benchmark |
| **Local UI** | `cli/ui/` (`app.ts`, `execute.ts`, `security.ts`, `i18n.ts`, `index.html`, CSP) | RPC allowlist, no secret logging, session handling, tx build/sign flows |
| **CLI bridge** | `cli/scripts/ui-bridge.ts` | Localhost-only, Origin allowlist, rate limits, sign-only (no key exfiltration) |
| **Docs** | `SECURITY.md`, this file | Threat model consistency |

**Tests auditors should run:** `cd cli && npm ci && npm run move:test && npm run cross-verify` (and `npm run typecheck`).

### Out of scope (unless explicitly added)

- IOTA **protocol v1.38.1-rc** features: Smart Accounts, built-in Move authenticators, `ClaimAccount`, `iota::public_key` / `signature_scheme` natives.
- **Mainnet** deployment, production wallet UX, bug bounty program.
- **IOTA CLI** / node implementation, validator economics, P-COOL scoring.
- Third-party npm beyond dependency review (`package-lock.json`).
- User device compromise (malware, shoulder surfing).

### Assets to protect

1. **Vault hybrid keys** (`.pqvault` passphrase, expert mnemonic) — full vault control.  
2. **Gas private key** (CLI keystore or browser-pasted `iotaprivkey1…`) — fees + deposits, **not** vault withdraw without (1).  
3. **Vault object ID** (`0x…`) — not secret, but loss blocks operability; not stored permanently by UI.

### Trust assumptions

- User runs UI/bridge from **this repo** on `127.0.0.1`.  
- Testnet RPC is honest enough for liveness (security does not rely on RPC confidentiality).  
- Published package ID on testnet matches the reviewed Move bytecode (supply chain of **your** publish).

### Non-goals for this audit

- Quantum proof beyond chosen SLH-DSA parameter set and hybrid design review.  
- Formal verification of entire IOTA framework.

---

## Deutsch

### Zweck

Nicht-verwahrter On-Chain-Tresor: **Hybrid-Autorisierung** (Ed25519 + SLH-DSA-SHA2-128s) für Auszahlung / Stake / Unstake / Schlüssel-Rotation; **separater** Gas-Signer. **Nur IOTA-Rebased-Testnet.**

### Im Scope

| Schicht | Pfade | Schwerpunkt |
|--------|--------|-------------|
| **Move** | `move/sources/pq_vault.move`, `slh_dsa_sha2_128s.move`, Tests | Zugriffskontrolle, Nonce/Replay, Saldo/Stake, SLH-Verifikation, Abbruchpfade |
| **CLI** | `cli/src/*` (Keys, Payloads V2, Chain-Id, Keystore, Cross-Verify, Gas-Benchmark) | Domänen V2 + `chain_id`, BCS ↔ Move, `.pqvault` |
| **UI** | `cli/ui/` | CSP, RPC-Allowlist, Sitzung, Transaktionsfluss |
| **Bridge** | `cli/scripts/ui-bridge.ts` | Nur localhost, Origin, Sign-only |

**Tests:** `npm run move:test`, `npm run cross-verify`, `npm run typecheck`.

### Nicht im Scope

- **v1.38.1-rc** Smart Accounts / Framework-Authenticators / ClaimAccount.  
- Mainnet, IOTA-Kerncode, Validator-Belohnungen.  
- Kompromittierte Endgeräte des Nutzers.

### Schutzgüter

1. **Vault-Schlüssel** — volle Tresor-Kontrolle.  
2. **Gas-Schlüssel** — Gebühren/Einzahlung, **keine** Auszahlung ohne (1).  
3. **Vault-Objekt-ID** — Betrieb, muss vom Nutzer gesichert werden.

### Review-Baseline

| Field | Value (2025-12-09) |
|--------|---------------------|
| Git tag | `audit-baseline-2025-12-09` → commit `55f960b` |
| Note | After this tag, `slh_dsa_sha2_128s.move` was gas-optimized (byte-identical output, differential tests against a frozen reference copy; see `docs/GAS_BENCHMARK.md`, round 3). A new baseline tag is needed before an audit. |
| Meaning | **Code freeze for external review** — not evidence of a completed audit |
| Testnet package (V2) | `0x0114ab53c95bc8b147b6fe5f756e85ff20febf08c47a92bd2616554c05017279` |
| Example vault (V2) | `0xabc10ba89c930a8f008b771e6e8ee4b4c3c890e600766450508181b061b8fbbe` |
| IOTA CLI | `iota 1.38.1-rc` (testnet publish line) |
| `@iota/iota-sdk` | `1.17.0` (`cli/package-lock.json`) |
| Post–epoch 752 regression | Pending until RPC `protocolVersion` ≥ 42 — `docs/EPOCH752_REGRESSION.md` §1b |