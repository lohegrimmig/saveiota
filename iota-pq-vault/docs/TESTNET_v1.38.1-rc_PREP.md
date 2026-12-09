# Testnet v1.38.1-rc — App-Vorbereitung (Protokoll 42)

**Release:** [v1.38.1-rc](https://github.com/iotaledger/iota/releases/tag/v1.38.1-rc) · **Protokollversion 42**  
**Testnet:** aktiv frühestens **2026-12-09 19:24 UTC** (Epoch **752**). Validatoren müssen vorher aktualisieren.

Diese App (**iota-pq-vault**) integriert **keine** Smart Accounts / Built-in-Authenticators (bewusst außerhalb Audit-Scope). Vorbereitung = **Kompatibilität** von Toolchain, RPC/SDK und **V2**-Vault (Payload + `chain_id`).

---

## Was das Protokoll für uns bedeutet

| Changelog (#) | Relevanz für PQ-Vault |
|---------------|----------------------|
| **#13770** `tx_context::chain_identifier` | Bereits abgebildet: `PQVault.chain_id` + V2-Payloads; Off-chain `chain-id.ts` / `vault-chain-id.ts` |
| **#13780** `tx_context::tx_nonce` | **Nicht** in Vault-Payloads (eigenes Vault-Nonce); später optional für Tx-Authenticator-Integration |
| **#13769–73, #13922** Smart Accounts / ClaimAccount | **Devnet**-Features; Testnet-Flags laut Release **nicht** für Smart Accounts — **kein App-Umbau nötig** |
| **#13954** P-COOL / Attestation Testnet | Transaktionen können unter Last länger pending sein; Withdraw mit SLH-Verify bleibt teuer — Retry + Explorer |
| **#13953** `bcs::to_bytes` gas nach Größe | Payload-Build on-chain minimal; Gas-Benchmark nach Republish erneut messen |
| **JSON-RPC #13257** | Teilfehler bei Multi-Get — UI/CLI nutzen einzelne `getObject` / `getTransactionBlock`; bei leeren Feldern `errors` prüfen |
| **#13913** `` ` ` `` kein Move-Identifier | Unser Code nicht betroffen |

---

## Pflicht-Checkliste (vor Epoch 752 / vor Main-Merge der Node-Version)

### 1. Toolchain

| Komponente | Ziel | Prüfung |
|------------|------|---------|
| **IOTA CLI** | **v1.38.1-rc** (oder neuer Testnet-Build aus Release-Assets) | `iota --version` |
| **Node / SDK** | `@iota/iota-sdk` **≥ 1.17** im `cli/` | `npm run check:toolchain` |
| **Move publish** | Gleiche Linie wie `move/Move.toml` (`rev = testnet` oder Tag `v1.38.1-rc`) | `cd move && iota move build` |

Windows-Asset (Beispiel): `iota-v1.38.1-rc-windows-x86_64.tgz` aus dem GitHub-Release.

**gRPC (Pflicht für `iota client publish` mit v1.38+):** In `~/.iota/iota_config/client.yaml` beim Testnet-Eintrag z. B. `grpc: "https://grpc.testnet.iota.cafe:443"` setzen (JSON-RPC-URL `api.testnet…` bleibt für SDK/UI).

**Windows Publish:** `cd cli && npm run move:publish:testnet` (Staging-Ordner, `Move.lock` zurück ins Repo) — [WINDOWS_MOVE_PUBLISH.md](./WINDOWS_MOVE_PUBLISH.md).

### 2. Bytecode & Vault (V2)

1. Package **neu publishen** (V2 `pq_vault` mit `chain_id`-Feld).  
2. **Neuen Vault** via UI/CLI `create_vault` (4. Arg: 32-Byte-Chain-ID — automatisch aus CLI).  
3. Alte **V1**-Vault-IDs in UI ersetzen; V1-Withdraw schlägt ohne `chain_id` fehl.

### 3. Regression

Vollständig: [EPOCH752_REGRESSION.md](./EPOCH752_REGRESSION.md)

```bash
cd iota-pq-vault/cli
npm ci
npm run check:toolchain
npm run typecheck
npm run move:test          # mit IOTA 1.23: implicit framework; mit 1.38+: optional move:test --publish-toml
npm run cross-verify
npm run ui:start           # Schritt 2: Netzwerk-Status (Protokoll 42) prüfen
```

### 4. Gas (Audit)

Nach V2-Vault:

```bash
npm run benchmark:withdraw-gas:keystore
```

Werte in [GAS_BENCHMARK.md](./GAS_BENCHMARK.md) und [AUDIT_BRIEF_FOR_FIRMS.md](./AUDIT_BRIEF_FOR_FIRMS.md).

---

## Smart Accounts (separates Update-Pack)

Nicht Teil der Epoch-752-Regression. Architektur und Phasen: [SMART_ACCOUNTS_UPDATE_PACK.md](./SMART_ACCOUNTS_UPDATE_PACK.md).

## Bewusst **nicht** in diesem Schritt

- Smart-Account-Erstellung / `ClaimAccount` (siehe Update-Pack oben)  
- Einbau von `tx_context::tx_nonce` in Vault-Signaturen  
- Mainnet  

Roadmap nach Audit: optionale **On-Chain-Prüfung** `chain_id == tx_context::chain_identifier(ctx)` in `create_vault` (nur mit CLI ≥ 1.38 veröffentlicht).

---

## English (one paragraph)

Upgrade **IOTA CLI** and **`@iota/iota-sdk`** to the **v1.38.1-rc / protocol 42** line before testnet epoch **752**, republish the **V2** Move package, create a **new vault** with on-chain `chain_id`, rerun regression and withdraw gas benchmark. Smart Accounts and built-in authenticators are **out of scope** for this PoC; chain binding is already handled via **V2 payloads** and `PQVault.chain_id`.