# Update-Pack: Smart Accounts (separat vom Audit-Baseline)

**Status:** Planung · **nicht** Teil von `audit-baseline-*` / V2-PQ-Vault-Audit  
**Voraussetzung:** [TESTNET_v1.38.1-rc_PREP.md](./TESTNET_v1.38.1-rc_PREP.md) erledigt (Protokoll 42, CLI/SDK, V2-Vault).  
**Netzwerk:** IOTA **v1.38+** mit aktivierten Feature-Flags (`enable_smart_accounts`, ggf. `enable_builtin_move_authenticators` — **zuerst Devnet**, Testnet folgt laut Foundation).

---

## Warum ein separates Pack?

| Grund | Konkret |
|--------|---------|
| **Audit** | Hybrid-PQ-Tresor (Ed25519+SLH in **App-Payloads**) ist ein anderes Trust-Modell als Framework-**SmartAccount** + **Tx-Authenticator**. Vermischen erhöht Scope und Kosten. |
| **Release-Rhythmus** | Smart Accounts rollen **nach** Protokoll 42 auf Testnet/Main aus; Baseline kann eingefroren bleiben. |
| **Rückbau** | Eigenes Paket/Branch → PQ-Vault V2 bleibt ohne Smart-Account-Abhängigkeit nutzbar. |

**Empfohlene Git-Linie:** `main` = PQ-Vault V2 · Branch `feature/smart-accounts-pack` oder Tag `smart-accounts-pack-v0.1` nur für dieses Bundle.

---

## Was das Pack **nicht** ersetzt

- **`PQVault` + V2-Signing** bleibt die **Fonds-Invariante** (SLH on-chain, Hybrid-Nonce, `chain_id`).
- Smart Accounts lösen **nicht** automatisch PQ-Signatur — sie sind eine **zweite Schicht** (wer darf die **Transaktion** ausführen / Gas / Sender).

---

## Architektur-Optionen (eine pro Pack-Version wählen)

### Option A — **Gas-Smart-Account only** (kleinstes Pack)

Gas-Zahler ist ein **`SmartAccount`**, Vault-Logik unverändert.

```mermaid
flowchart LR
  subgraph offchain [Off-chain]
    PQ[Hybrid PQ keys]
    GasSA[Smart Account gas key]
  end
  subgraph chain [On-chain]
    Vault[PQVault V2]
    SA[SmartAccount gas]
  end
  PQ -->|sign V2 payload| Vault
  GasSA -->|pays tx fee| SA
  SA -->|sender in PTB| Vault
```

- **Plus:** Bessere Gas-UX (kein Plain-Key in UI-Bridge nötig für Fees).
- **Minus:** Vault-Schlüssel weiterhin `.pqvault`; kein PQ in Smart Account.

### Option B — **Hybrid + Builtin-Authenticator** (mittleres Pack)

Ed25519-Teil über **`iota::smart_account_builtin_authenticator`** / `public_key`; **SLH-DSA bleibt** in `pq_vault` (weiterhin custom Move + Off-chain).

- PTB: Smart-Account-Auth für Tx-Rahmen + Move-Call `withdraw` mit SLH-Sig wie heute.
- **Audit:** Zusatz-Review Framework-Auth + Binding Auth ↔ Vault-Payload.

### Option C — **ClaimAccount + explizite Adresse** (später / Main)

Nutzer **claimed** explizite Account-Adresse; Plain-Signatures für diese Adresse verboten (`reject_plain_signatures_for_explicit_accounts`).

- Nur sinnvoll wenn Produkt von „implicit address“ weg will.
- **Höchster** Integrations- und Testaufwand.

**Empfehlung für erstes Pack:** **Option A** shipped, **Option B** als `smart-accounts-pack-v0.2` spezifizieren.

---

## Pack-Inhalt (Verzeichnis / Artefakte)

Alles **zusätzlich** unter `iota-pq-vault/`, ohne `pq_vault.move` / `slh_dsa_sha2_128s.move` im Audit-Baseline-Tag anzufassen:

| Artefakt | Zweck |
|----------|--------|
| `docs/SMART_ACCOUNTS_UPDATE_PACK.md` | Dieses Dokument |
| `docs/SMART_ACCOUNTS_INTEGRATION.md` | Schritt-für-Schritt Devnet/Testnet (Flags, RPC, Explorer) |
| `move/smart_accounts_pack/` | Separates Move-Paket `iota_pq_vault_sa::pack_meta` (v0.1 Metadaten; erweiterbar) |
| `cli/src/smart-account/` | Feature-Flag, `iotax_getSmartAccounts` RPC, Smoke |
| `cli/ui/smart-account.ts` | UI-Panel in Schritt 2 (`?smartAccount=1`) |
| `npm run smoke:smart-account` | RPC-Verfügbarkeit + Protokollversion |
| `npm run move:build:sa-pack` | SA-Move-Paket bauen |
| `docs/SMART_ACCOUNTS_AUDIT_ADDENDUM.md` | Delta-Scope für zweite Audit-Runde |

**Feature-Flag in UI:** Standard aus; nur wenn `localStorage` / URL-Flag gesetzt — keine Regression für Epoch-752-Checkliste.

---

## Phasen & Aufwand (grob)

| Phase | Inhalt | Abhängigkeit | Aufwand |
|-------|--------|--------------|---------|
| **P0** | SDK/CLI-Beispiele: `getSmartAccounts`, SA by key (RPC #13939) | Protokoll 42, Devnet-Flags | 1–2 d |
| **P1** | Option A: Gas-SA + bestehende PQ-Withdraw-Pipeline | V2-Vault live | 3–5 d |
| **P2** | Option B: Ed25519 über Builtin-Authenticator, SLH unverändert | P1 + Framework-Docs | 1–2 Wochen |
| **P3** | Option C + Mainnet-Hardening | Foundation Testnet/Main-Flags | separat planen |

**Tests:** Eigenes `npm run move:test:smart-accounts` gegen Devnet-Pin; **nicht** in die 11 Baseline-Tests mischen.

---

## Protokoll-APIs (Referenz v1.38.1-rc)

Zum Nachlesen im [Release v1.38.1-rc](https://github.com/iotaledger/iota/releases/tag/v1.38.1-rc):

- `iota::tx_context::chain_identifier` — bereits via `PQVault.chain_id` + V2 abgedeckt.
- `iota::tx_context::tx_nonce` — relevant wenn **Authenticator** über Tx-Nonce bindet; **vor** PQ-Signatur Gas-Coin festlegen (Release-Hinweis).
- `iota::public_key`, `iota::signature_scheme`, `builtin_authenticator_functions`
- `iota::smart_account`, `ClaimAccount` (Kind)

---

## Sicherheit / Threat-Model-Delta

| Thema | PQ-Vault V2 (Baseline) | + Smart Account Pack |
|--------|------------------------|----------------------|
| Wer signiert Withdraw-Payload? | Hybrid PQ (Ed+SLH) | unverändert |
| Wer sendet die Tx? | Gas-Ed25519 (heute) | SA-Authenticator (neu) |
| Replay Tx-Ebene | Vault-Nonce | zusätzlich `tx_nonce` / SA-Regeln prüfen |
| RPC | Allowlist | unverändert; ggf. `iotax_getSmartAccounts` |

**Regel:** Ein kompromittierter **Gas-SA** darf **weiterhin nicht** withdrawen ohne PQ-Keys.

---

## Checkliste „Pack fertig für Devnet“

- [ ] `feature/smart-accounts-pack` von getaggedem `audit-baseline-*` abzweigen  
- [ ] Devnet-RPC + Flags in `SMART_ACCOUNTS_INTEGRATION.md` dokumentiert  
- [ ] Smoke: SA create → fund → `PQVault` deposit → hybrid withdraw  
- [ ] UI/CLI Default **ohne** SA; Feature-Flag dokumentiert  
- [ ] **Kein** Merge in Audit-Baseline ohne expliziten Scope-Erweiterungs-Review  
- [ ] Optionales **Audit-Addendum** oder separater Audit-Auftrag

---

## English summary

Ship Smart Account support as a **separate update pack** (branch/tag, optional Move package, feature-flagged UI) **after** freezing the V2 PQ-vault audit baseline. Start with **gas Smart Account only**; add builtin authenticators for the Ed25519 leg later; keep SLH-DSA verification in `pq_vault`. Do not merge into the baseline audit without a dedicated scope addendum.