# Sav(e)IOTA PQ-Vault (`iota-pq-vault`)

**Sav(e)IOTA — hybrid vault for IOTA: Ed25519 + post-quantum, local. Testnet first — mainnet after audit.**

Official on-chain and tooling package for [Sav(e)IOTA](../README.md).

| | |
|---|---|
| **Product** | [Sav(e)IOTA](../README.md) |
| **This package** | Move modules `pq_vault` + `slh_dsa_sha2_128s`, CLI, local UI |
| **Reviewer baseline** | Git tag `audit-baseline-2025-12-09` on commit `55f960b` (code freeze — **not** a completed security audit) |
| **Testnet V2 package** | `0x0114ab53c95bc8b147b6fe5f756e85ff20febf08c47a92bd2616554c05017279` |
| **Example V2 vault** | `0xabc10ba89c930a8f008b771e6e8ee4b4c3c890e600766450508181b061b8fbbe` |

> **EXPERIMENTAL PROOF-OF-CONCEPT — NOT CRYPTOGRAPHICALLY AUDITED.**  
> **FOR IOTA TESTNET AND RESEARCH USE ONLY. DO NOT USE WITH REAL MAINNET FUNDS.**

**Sav(e)IOTA** combines **Ed25519** with **SLH-DSA-SHA2-128s** (NIST FIPS 205) in a non-custodial on-chain vault, with **native in-vault staking**. The transaction sender pays gas; **withdrawals, staking, unstaking, and key rotation** require **both** signatures over domain-separated payloads (V2 includes per-network `chain_id`). Legacy **V1** vaults remain drainable via the [release registry](cli/src/vault-release-registry.ts).

Provided **“AS IS”** without warranty or hosted services. All tooling is **local-only** (`127.0.0.1`) — no telemetry or remote key handling.

## Architecture

| Property | Behavior |
|----------|----------|
| `PQVault<T>` abilities | `has key` **only** (no `store`) — **shared object** since V2.1 (`create_vault` calls `share_object`); not `public_transfer`-able. Any sender may submit vault txs; authority = hybrid signatures only. Pre-V2.1 vaults remain address-owned by their creator. |
| Admin / fees | None — non-custodial, no `UpgradeCap` over user vaults |
| PQ verification order | Input checks → sig lengths (64 / 7856) → `ed25519_verify` → `fips205::slh_dsa_sha2_128s::verify` (vendored [fips205-move](./move/sources/fips205/VENDORED.md)) → `nonce++` |
| Staking | `ObjectTable<ID, StakedIota>` — stake/unstake via `iota_system` non-entry helpers |
| `scheme_id` | `1` = `ED25519_PLUS_SLH_DSA_SHA2_128S`; `rotate_keys` for future ML-DSA migration |

## Repository layout

```text
iota-pq-vault/
├── move/          # On-chain modules + Move unit tests
└── cli/           # Local TypeScript tooling (keygen, deploy, stake, withdraw, cross-verify)
```

## Build & test (Move)

`move/Move.toml` pins the framework at **`rev = "testnet"`** for reproducible publishes. Your installed **`iota` CLI must be built from that same branch** for `iota move test` to work with the pinned deps (otherwise you may hit `iota_system::protocol_config` VM errors). With the stock CLI bundled with IOTA 1.23.x, use the helper script that temporarily swaps in `Move.implicit.toml`:

```bash
cd move && iota move build          # publish build (testnet-pinned framework)
cd cli && npm install && npm run move:test   # unit tests (CLI-bundled framework), gas = 500M
```

On Windows, if publish hits `Move.lock` EPERM inside the repo, use `cd cli && npm run move:publish:testnet` ([docs/WINDOWS_MOVE_PUBLISH.md](docs/WINDOWS_MOVE_PUBLISH.md)).

SLH-DSA verification tests are gas-heavy; the helper passes `-i 500000000`.

### Gas benchmarks (indicative)

| Operation | Dominant cost | Notes |
|-----------|---------------|--------|
| `slh_dsa_sha2_128s::verify` | ~2 099 SHA-256 hashes | FIPS-205 128s verify path |
| `withdraw` / `stake` / `unstake` / `rotate_keys` | SLH verify + 1× Ed25519 native | Run `iota move test` with gas profiling enabled in your CLI build |
| `deposit` | Balance join only | No PQ verify |

Exact gas depends on IOTA protocol config and compiler version; treat numbers as **order-of-magnitude** for testnet budgeting.

## UI preview (screenshots)

No local install needed to see the wizard layout — [docs/screenshots/](docs/screenshots/README.md) (English + Deutsch step 1, steps 2–4 EN).

## Lokale Oberfläche (ohne Terminal)

Für **nicht-technische Nutzer**: ein geführter Assistent im Browser — **nur auf Ihrem PC** (`127.0.0.1`), keine Cloud, keine Telemetrie. Besser als eine lose HTML-Datei vom Netz: gebündelte Bibliotheken, dieselbe Logik wie die CLI, optional Anbindung an den **IOTA CLI Keystore**.

```bash
cd cli
npm install
npm run ui:start    # Bridge + UI + Browser (Windows auch: scripts/start-vault-ui.ps1)
# oder manuell:
npm run ui          # nur Oberfläche http://127.0.0.1:5173
npm run ui:bridge   # in zweitem Terminal — Gas-Signatur ohne Key im Browser
```

Schritt 1 **Standard: verschlüsseltes Profil** (`.pqvault` + Passphrase, keine Wortliste im Browser). **24 Wörter nur im Expertenmodus.** Schritt 2 **„IOTA CLI Keystore“** → Gas (Schlüssel verlässt nicht die CLI). Schritt 4: **Einzahlung, Auszahlung, Stake, Unstake** (Hybrid-Signatur im Tab nur mit Profil/Experte; sonst CLI).

Sicherheitsmodell & Grenzen: [SECURITY.md](SECURITY.md). Audit-Scope & Protokoll-42-Regression: [docs/AUDIT_SCOPE.md](docs/AUDIT_SCOPE.md), [docs/EPOCH752_REGRESSION.md](docs/EPOCH752_REGRESSION.md).

Statische Version: `npm run ui:build` → `cli/ui-dist/` (weiterhin nur Testnet-RPC).

## CLI (local or npm)

**GitHub Packages:** [`@lohegrimmig/saveiota-cli`](docs/GITHUB_PACKAGES.md) — `npm install @lohegrimmig/saveiota-cli` (requires `.npmrc` + GitHub token with `read:packages`).

```bash
cd cli
npm install
npm run cross-verify          # noble ↔ Move-aligned TS verifier
npm run keygen -- --generate  # new 24-word mnemonic + hybrid public keys
```

**Testnet deploy / ops** (after `iota move publish` and setting env vars):

```bash
export IOTA_PQ_VAULT_PACKAGE_ID=0x...
export IOTA_PQ_VAULT_MNEMONIC="your 24 words ..."
export IOTA_PQ_VAULT_ID=0x...        # vault object ID

npm run deploy-vault
npm run withdraw    # RECIPIENT_ADDRESS, WITHDRAW_IOTA
npm run stake       # VALIDATOR_ADDRESS, STAKE_IOTA
npm run stake -- --unstake   # STAKED_IOTA_ID
```

Regenerate Move hybrid test vectors:

```bash
npm run gen-vault-vectors
```

## Sicherheit für Nutzer (kurz)

Dieser Tresor nutzt **zwei getrennte Schlüssel-Welten**. Das ist absichtlich — nicht redundant.

### Gas-Wallet (IOTA-Adresse mit IOTA für Gebühren)

- Bezahlt **nur** Netzwerkgebühren und führt Transaktionen **aus**, die du (oder dein Programm) baust.
- Kann **einzahlen** (`deposit`) und den Vault **anlegen** (`create_vault`).
- **Kann den Tresor-Inhalt nicht leeren**, nicht staken/unstaken und keine Schlüssel rotieren — dafür fehlen die **Hybrid-Signaturen**.

**Wenn nur der Gas-Schlüssel gestohlen wird:** Der Angreifer kontrolliert dein **freies IOTA auf dieser Adresse** (und kann z. B. Gas verbrennen oder Einzahlungen machen). Er bekommt **keinen automatischen Zugriff** auf das Geld **im** PQ-Vault. Das Vault-Objekt lässt sich zudem nicht per `public_transfer` wegtragen.

### Vault-Schlüssel (24 Wörter → Ed25519 + Post-Quantum SLH-DSA)

- Steuert **Auszahlung, Stake, Unstake und Schlüssel-Rotation** — jeweils mit **zwei** Signaturen (klassisch + post-quantum) und einer fortlaufenden **Nonce** (Schutz vor Wiederverwendung alter Signaturen).
- Die Wörter sind **kein „Aktivierungsschalter für später“**, sondern der **laufende Besitznachweis** für alles, was den Vault verlassen darf.
- **Offline sichern** (Papier/Metall), nicht in Chats, Screenshots oder Clouds.

**Wenn die Vault-Mnemonic gestohlen wird:** Ein Angreifer kann **Auszahlungen und Staking-Aktionen signieren**. Zum Einsenden braucht er noch **Gas** (eigene oder deine Wallet). Praktisch gilt: **Volle Kontrolle über den Vault-Inhalt**, sobald Transaktionen on-chain landen.

**Empfehlung:** Gas in der **IOTA CLI** (lokal), Vault-Mnemonic **getrennt** aufbewahren; in der UI **„IOTA CLI Keystore“** + Bridge nutzen, damit der Gas-Key **nicht im Browser** liegt.

**V2 migrate:** [docs/V2_MIGRATION.md](docs/V2_MIGRATION.md) · **Pre-publish:** `cd cli && npm run check:v2-ready`  
**Smart Accounts (optional pack):** [docs/SMART_ACCOUNTS_UPDATE_PACK.md](docs/SMART_ACCOUNTS_UPDATE_PACK.md) · UI: `?smartAccount=1` · `npm run smoke:smart-account`

Details für Entwickler: [SECURITY.md](SECURITY.md). Audit baseline: [docs/AUDIT_SCOPE.md](docs/AUDIT_SCOPE.md); **Testnet v1.38.1-rc / Protokoll 42:** [docs/TESTNET_v1.38.1-rc_PREP.md](docs/TESTNET_v1.38.1-rc_PREP.md); Regression: [docs/EPOCH752_REGRESSION.md](docs/EPOCH752_REGRESSION.md).

### Authenticator / Passkey statt Mnemonic?

**Kurz:** Ein Hardware-**Authenticator** (FIDO2/Passkey, YubiKey o. Ä.) ist für die **Gas-Wallet** bzw. **Transaktions-Signatur** oft **sicherer** als ein Software-Key (Phishing, Malware). Er **ersetzt die Vault-Mnemonic in diesem PoC aber nicht automatisch** und ist **nicht per se „sicherer“ für den gesamten Hybrid-Tresor**.

| Thema | Mnemonic (heute) | Authenticator (typisch) |
|--------|------------------|-------------------------|
| **Was on-chain im Vault steht** | Öffentliche Ed25519- + SLH-DSA-Keys | Ebenfalls **öffentliche** Keys — unabhängig vom Speicherort |
| **Ed25519-Teil der Hybrid-Signatur** | Aus Mnemonic ableitbar | Passkey/Secure Element kann Ed25519 (oder P-256) **gegen Export schützen** — **wenn** ihr die Signatur über definierte Payloads führt |
| **SLH-DSA-Teil (~7,8 KB Sig)** | Aus derselben Mnemonic ableitbar (stateless) | Kaum in Standard-Authenticators; braucht **eigenes PQ-Modul**, Software-HSM oder zweites Gerät |
| **Backup / Verlust** | 24 Wörter = Wiederherstellung | Passkeys sind oft **gerätegebunden**; Recovery ist Anbieter-/Gerätepolitik |
| **IOTA-Tx-„Authenticator“** | Separates Feature (Move-Auth an der Transaktion) | Schützt **die Transaktion**, nicht automatisch die **Vault-Payload** — das sind zwei Ebenen |

**Fazit:** Mnemonic ist hier vor allem **ein praktischer Weg, Ed25519 + SLH-DSA aus einem Geheimnis abzuleiten** — nicht der einzig mögliche. **Sicherer im Alltag** wäre oft eine **Aufteilung**: Ed25519 im **Authenticator**, SLH-DSA-Secret **getrennt** (zweites Gerät / Offline-PQ-Key / spätere native Precompiles). Dafür ist `rotate_keys` und `scheme_id` vorgesehen; neue Schemes (z. B. Passkey + SLH oder ML-DSA) wären **Erweiterungen** dieses Repos, nicht nur ein UI-Tausch.

On-chain Minimum für Staking: **1 IOTA** pro `stake_from_vault` (`MIN_STAKING_THRESHOLD` im IOTA-System). `IotaSystemState`-Objekt auf Testnet: `0x000…005` (nicht Package `0x3`).

## Signing payloads (canonical)

| Action | Prefix |
|--------|--------|
| Withdraw | `IOTA_PQ_VAULT_V2 \|\| chain_id[32] \|\| vault_id \|\| recipient \|\| bcs(amount) \|\| bcs(nonce)` |
| Stake | `IOTA_PQ_VAULT_STAKE_V2 \|\| chain_id[32] \|\| vault_id \|\| validator \|\| bcs(amount) \|\| bcs(nonce)` |
| Unstake | `IOTA_PQ_VAULT_UNSTAKE_V2 \|\| chain_id[32] \|\| vault_id \|\| staked_iota_id \|\| bcs(nonce)` |
| Rotate | `IOTA_PQ_VAULT_ROTATE_V2 \|\| chain_id[32] \|\| vault_id \|\| new_ed_pk \|\| new_slh_pk \|\| bcs(nonce)` |

`chain_id` is the 32-byte genesis checkpoint digest (same as `tx_context::chain_identifier` on network); stored in `PQVault.chain_id` at creation. Resolve off-chain via `fetchChainIdBytes` / `signingChainIdForVault` (`cli/src/chain-id.ts`, `vault-chain-id.ts`).

Withdraw gas: `cd cli && npm run benchmark:withdraw-gas` — see `docs/GAS_BENCHMARK.md`.

## Acknowledgements

On-chain SLH-DSA verification uses [fips205-move](https://github.com/alexsporn/fips205-move) by Alexander Sporn (Apache-2.0), vendored unmodified under `move/sources/fips205/` — see [VENDORED.md](./move/sources/fips205/VENDORED.md). Signatures produced by `@noble/post-quantum` (CLI signer) are cross-checked against it in `move/tests/slh_dsa_verifier_tests.move`. The project's earlier in-house verifier was replaced because it cost ~14× more gas and had no NIST ACVP coverage.

## License

MIT — see [LICENSE](./LICENSE).