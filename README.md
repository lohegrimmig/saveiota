<div id="top"></div>

<div align="center">

# Sav(e)IOTA

**Hybrid vault for IOTA: Ed25519 + post-quantum, local. Testnet first — mainnet after audit.**

<sub>Repository: <a href="https://github.com/lohegrimmig/saveiota">saveiota</a> · Core package: <code>iota-pq-vault</code></sub>

<br/>

| [**English**](#english) | [**Deutsch**](#deutsch) | [**Español**](#español) |
| :---------------------: | :---------------------: | :---------------------: |

<sub>Click a language · Sprache wählen · Elija idioma</sub>

</div>

---

<a id="english"></a>

## English

> **EXPERIMENTAL — NOT CRYPTOGRAPHICALLY AUDITED.**  
> **IOTA TESTNET / RESEARCH ONLY. NO MAINNET FUNDS.**

### What is Sav(e)IOTA?

**Sav(e)IOTA — hybrid vault for IOTA: Ed25519 + post-quantum, local. Testnet first — mainnet after audit.**

**Sav(e)IOTA** is an open-source product line for **self-custodied cold storage on IOTA Rebased**: your assets live in an on-chain **PQ vault** you control, while keys and signing stay **on your computer** (`127.0.0.1`) — no hosted wallets, no telemetry, no cloud custody.

The name reflects the goal: **save value on IOTA** with cryptography meant to stay relevant as quantum computers mature (**harvest-now, decrypt-later** awareness). The first shipping module is **`iota-pq-vault`**: **Ed25519** plus **SLH-DSA-SHA2-128s** (NIST FIPS 205). Sensitive actions need **both** signatures, domain-separated payloads, and a monotonic **nonce**.

| | |
|---|---|
| **Product** | Sav(e)IOTA — hybrid PQ vault for IOTA |
| **Status** | Testnet PoC · reviewer baseline tag `audit-baseline-2025-12-09` (code freeze, **not** a completed audit) |
| **Chain** | IOTA Rebased (MoveVM), testnet |
| **License** | MIT — [iota-pq-vault/LICENSE](./iota-pq-vault/LICENSE) |

### What's new in v0.3.0

- **Android app (experimental).** Every GitHub release gets a fresh APK (`saveiota-android-<version>-testnet.apk`) plus SHA-256 checksums; APKs on older releases are removed. See [iota-pq-vault/mobile/README.md](./iota-pq-vault/mobile/README.md).
- **CI and supply chain.** Every pull request runs the Move tests and the CLI/UI builds; all GitHub Actions are pinned to commit SHAs; Dependabot proposes dependency updates.
- The on-chain Move package is unchanged (0.2.0); only the CLI, UI and app are 0.3.0.

### What's new in v0.2.0

- **Shared vault — gas key is no longer a single point of failure.** New vaults are shared objects: any gas wallet can submit vault transactions, and only the hybrid Ed25519 + SLH-DSA signatures authorize them. Losing the gas key no longer locks the vault, and an attacker who breaks the (classical) gas key cannot freeze it. Vaults created with v0.1.0 stay bound to their creating gas address — migrate by withdrawing into a new vault.
- **~14× cheaper withdrawals.** SLH-DSA verification now uses the gas-optimized, NIST ACVP-tested [fips205-move](https://github.com/alexsporn/fips205-move) (vendored unmodified, Apache-2.0): withdraw ≈ **0.18 IOTA** instead of ≈ 2.58 IOTA. Keys and signatures are unchanged.
- Still **hybrid and post-quantum**: every outflow needs both signatures. Still **unaudited, testnet only**. Details: [CHANGELOG.md](./CHANGELOG.md).

### Features

**On-chain (`PQVault`)**

- Hybrid vault object (`has key` only) — no `public_transfer`, no admin fees  
- **Shared object** (since V2.1): any gas wallet can submit vault transactions — authority comes only from the hybrid signatures, so losing or leaking the gas key cannot freeze the vault  
- **Deposit** without PQ verify; **withdraw / stake / unstake / rotate_keys** with Ed25519 + SLH-DSA  
- **V2** payloads bind to network `chain_id`; legacy **V1** vaults can still be drained via publish-era registry  
- In-vault staking via `iota_system`; SLH-DSA verification via vendored [fips205-move](https://github.com/alexsporn/fips205-move) (gas-optimized, NIST ACVP-tested; ~0.18 IOTA per withdraw)

**CLI & local browser wizard**

- `.pqvault` encrypted profiles, deploy/deposit/withdraw/stake, cross-verify with Move  
- Four-step UI: keys → gas/network → vault → operate (CLI gas bridge supported)

### Two keys (vault vs gas)

| | **Vault key** (step 1) | **Gas wallet** (step 2) |
|--|------------------------|-------------------------|
| **Purpose** | Hybrid signatures for withdraw / stake / unstake | Pay fees; **source** for deposits into the vault |
| **Loss** | Without backup, vault is **unusable** on-chain | New gas wallet OK if **vault** backup exists (shared vaults, V2.1+; older vaults stay bound to the creating gas address) |
| **Theft of this key alone** | Full vault control (+ gas to send txs) | No withdraw; only gas / deposits |

The **vault object ID** is not a bank IBAN — deposits use the `deposit` transaction from your gas wallet.

Details: [iota-pq-vault/README.md](./iota-pq-vault/README.md) · [SECURITY.md](./iota-pq-vault/SECURITY.md) · [docs/AUDIT_SCOPE.md](./iota-pq-vault/docs/AUDIT_SCOPE.md)

### Android app (experimental)

The same wizard runs as an Android app (Capacitor): keys and signing stay on the phone, the post-quantum signature takes ~10–30 s. APKs are attached to [GitHub releases](https://github.com/lohegrimmig/saveiota/releases). Testnet only — details and build steps: [iota-pq-vault/mobile/README.md](./iota-pq-vault/mobile/README.md).

### UI preview (no install)

Local wizard — **screenshots** from the app ([full set](./iota-pq-vault/docs/screenshots/README.md)):

| Keys | Network | Vault | Operate |
|:---:|:---:|:---:|:---:|
| ![Step 1 Keys](./iota-pq-vault/docs/screenshots/ui-overview-step-01-keys-en.png) | ![Step 2 Network](./iota-pq-vault/docs/screenshots/ui-step-02-network-en.png) | ![Step 3 Vault](./iota-pq-vault/docs/screenshots/ui-step-03-vault-en.png) | ![Step 4 Operate](./iota-pq-vault/docs/screenshots/ui-step-04-operate-en.png) |

### Quick start

```bash
git clone https://github.com/lohegrimmig/saveiota.git
cd saveiota
npm run ui:start    # UI http://127.0.0.1:5173 + bridge :39281
```

```bash
cd iota-pq-vault/cli && npm install && npm run check:v2-ready
```

**Never commit:** `*.pqvault`, `.vault-mnemonic.local`, `.env`, private keys.

### Repository layout

```text
saveiota/                  # Sav(e)IOTA monorepo (this repo)
├── package.json           # npm run ui:* wrapper
└── iota-pq-vault/         # Move contracts + CLI + UI + docs
```

**CLI (npm):** install [`@lohegrimmig/saveiota-cli`](./iota-pq-vault/docs/GITHUB_PACKAGES.md) from **GitHub Packages** — [Packages](https://github.com/lohegrimmig/saveiota/packages)

**Links:** [Technical README](./iota-pq-vault/README.md) · [Security](./iota-pq-vault/SECURITY.md) · [V2 migration](./iota-pq-vault/docs/V2_MIGRATION.md) · https://github.com/lohegrimmig/saveiota

---

<a id="deutsch"></a>

## Deutsch

> **EXPERIMENTELL — NICHT KRYPTOGRAFISCH AUDITIERT.**  
> **NUR IOTA TESTNET / FORSCHUNG. KEIN MAINNET-GELD.**

### Was ist Sav(e)IOTA?

**Sav(e)IOTA — hybrid vault for IOTA: Ed25519 + post-quantum, local. Testnet first — mainnet after audit.**

**Sav(e)IOTA** ist eine Open-Source-Produktlinie für **selbst verwahrte Cold Storage auf IOTA Rebased**: Vermögen liegt in einem On-Chain-**PQ-Tresor**, den nur Sie steuern; Schlüssel und Signaturen bleiben **lokal** auf Ihrem Rechner (`127.0.0.1`) — keine verwahrten Wallets, keine Telemetrie, keine Cloud.

Der Name steht für **Wert auf IOTA sichern** mit Verfahren, die auch im Blick auf **Quantencomputer** (Harvest-now-decrypt-later) sinnvoll bleiben sollen. Das erste Modul ist **`iota-pq-vault`**: **Ed25519** + **SLH-DSA-SHA2-128s** (NIST FIPS 205). Kritische Aktionen verlangen **beide** Signaturen, feste Payloads und eine **Nonce**.

| | |
|---|---|
| **Produkt** | Sav(e)IOTA — Hybrid-PQ-Vault für IOTA |
| **Status** | Testnet-PoC · Reviewer-Baseline `audit-baseline-2025-12-09` (Code-Freeze, **kein** abgeschlossenes Audit) |
| **Chain** | IOTA Rebased (MoveVM), Testnet |
| **Lizenz** | MIT — [iota-pq-vault/LICENSE](./iota-pq-vault/LICENSE) |

### Neu in v0.3.0

- **Android-App (experimentell).** Jedes GitHub-Release erhält eine frisch gebaute APK (`saveiota-android-<version>-testnet.apk`) samt SHA-256-Prüfsummen; APKs älterer Releases werden entfernt. Siehe [iota-pq-vault/mobile/README.md](./iota-pq-vault/mobile/README.md).
- **CI und Lieferkette.** Jeder Pull Request führt die Move-Tests und die CLI/UI-Builds aus; alle GitHub Actions sind auf Commit-SHAs festgelegt; Dependabot schlägt Abhängigkeits-Updates vor.
- Das On-Chain-Move-Paket ist unverändert (0.2.0); nur CLI, UI und App stehen auf 0.3.0.

### Neu in v0.2.0

- **Geteilter Tresor — der Gas-Key ist kein Single Point of Failure mehr.** Neue Tresore sind geteilte Objekte: Jede Gas-Wallet kann Tresor-Transaktionen senden, berechtigt wird nur über die Hybrid-Signaturen (Ed25519 + SLH-DSA). Gas-Key verloren heißt nicht mehr Tresor gesperrt, und wer den (klassischen) Gas-Key bricht, kann den Tresor nicht einfrieren. Tresore aus v0.1.0 bleiben an ihre Gas-Adresse gebunden — Umzug per Auszahlung in einen neuen Tresor.
- **Auszahlungen ~14× günstiger.** Die SLH-DSA-Prüfung nutzt jetzt das gas-optimierte, mit NIST-ACVP-Vektoren getestete [fips205-move](https://github.com/alexsporn/fips205-move) (unverändert eingebunden, Apache-2.0): Auszahlung ≈ **0,18 IOTA** statt ≈ 2,58 IOTA. Schlüssel und Signaturen bleiben gleich.
- Weiterhin **hybrid und post-quantum**: Jeder Abfluss braucht beide Signaturen. Weiterhin **nicht auditiert, nur Testnet**. Details: [CHANGELOG.md](./CHANGELOG.md).

### Funktionen

**On-chain (`PQVault`)**

- Tresor nur `has key` — kein `public_transfer`, keine Vault-Gebühren  
- **Geteiltes Objekt** (ab V2.1): jede Gas-Wallet kann Vault-Transaktionen senden — Berechtigung nur über die Hybrid-Signaturen; Verlust oder Diebstahl des Gas-Keys kann den Tresor nicht einfrieren  
- **Einzahlung** ohne PQ-Verify; **Auszahlung / Stake / Unstake / rotate_keys** hybrid signiert  
- **V2** mit `chain_id`; alte **V1**-Vaults per Publish-Ära noch leerbar  
- Staking über `iota_system`; SLH-DSA-Verifikation über eingebundenes [fips205-move](https://github.com/alexsporn/fips205-move) (gas-optimiert, mit NIST-ACVP-Vektoren getestet; ~0,18 IOTA pro Auszahlung)

**CLI & lokaler Browser-Assistent**

- `.pqvault`-Profile, Deploy/Deposit/Withdraw/Stake, Cross-Verify mit Move  
- Vier Schritte: Schlüssel → Gas/Netz → Vault → Betrieb (CLI-Gas-Bridge)

### Zwei Schlüssel (Vault vs Gas)

| | **Vault-Schlüssel** (Schritt 1) | **Gas-Wallet** (Schritt 2) |
|--|----------------------------------|----------------------------|
| **Zweck** | Hybrid-Signatur für Auszahlung / Stake / Unstake | Gebühren; **Quelle** für Einzahlungen in den Tresor |
| **Verlust** | Ohne Backup Tresor **nicht steuerbar** | Neue Gas-Wallet möglich; **Vault-Backup** nötig (geteilte Vaults ab V2.1; ältere Vaults bleiben an die erstellende Gas-Adresse gebunden) |
| **Nur dieser Key gestohlen** | Volle Vault-Kontrolle (+ Gas) | Keine Auszahlung; nur Gas / Einzahlungen |

Die **Vault-Objekt-ID** ist **keine** Überweisungsadresse — Einzahlung per `deposit` aus der Gas-Wallet.

Details: [iota-pq-vault/README.md](./iota-pq-vault/README.md) · [SECURITY.md](./iota-pq-vault/SECURITY.md) · [docs/AUDIT_SCOPE.md](./iota-pq-vault/docs/AUDIT_SCOPE.md)

### Android-App (experimentell)

Derselbe Assistent läuft als Android-App (Capacitor): Schlüssel und Signaturen bleiben auf dem Handy, die Post-Quanten-Signatur dauert ~10–30 s. APKs hängen an den [GitHub-Releases](https://github.com/lohegrimmig/saveiota/releases). Nur Testnet — Details und Build: [iota-pq-vault/mobile/README.md](./iota-pq-vault/mobile/README.md).

### UI-Vorschau (ohne Installation)

Screenshots des lokalen Assistenten ([alle Bilder](./iota-pq-vault/docs/screenshots/README.md)) — siehe englischer Abschnitt oben.

### Schnellstart

```bash
git clone https://github.com/lohegrimmig/saveiota.git
cd saveiota
npm run ui:start    # UI http://127.0.0.1:5173 + Bridge :39281
```

```bash
cd iota-pq-vault/cli && npm install && npm run check:v2-ready
```

**Nicht committen:** `*.pqvault`, `.vault-mnemonic.local`, `.env`, Private Keys.

### Struktur

```text
saveiota/                  # Sav(e)IOTA-Monorepo
├── package.json           # npm run ui:* Wrapper
└── iota-pq-vault/         # Move + CLI + UI + Doku
```

**CLI (npm):** [`@lohegrimmig/saveiota-cli`](./iota-pq-vault/docs/GITHUB_PACKAGES.md) über **GitHub Packages** — [Packages](https://github.com/lohegrimmig/saveiota/packages)

**Links:** [Technische README](./iota-pq-vault/README.md) · [Sicherheit](./iota-pq-vault/SECURITY.md) · [V2-Migration](./iota-pq-vault/docs/V2_MIGRATION.md) · https://github.com/lohegrimmig/saveiota

---

<a id="español"></a>

## Español

> **EXPERIMENTAL — NO AUDITADO CRIPTOGRÁFICAMENTE.**  
> **SOLO IOTA TESTNET / INVESTIGACIÓN. NO USE FONDOS DE MAINNET.**

### ¿Qué es Sav(e)IOTA?

**Sav(e)IOTA — hybrid vault for IOTA: Ed25519 + post-quantum, local. Testnet first — mainnet after audit.**

**Sav(e)IOTA** es una línea de producto **open source** para **autocustodia en frío en IOTA Rebased**: los activos viven en una **bóveda PQ** on-chain que usted controla; las claves y firmas permanecen **en su equipo** (`127.0.0.1`) — sin custodia en la nube ni telemetría.

El nombre expresa **guardar valor en IOTA** con criptografía pensada también para el riesgo **harvest-now, decrypt-later**. El primer módulo es **`iota-pq-vault`**: **Ed25519** + **SLH-DSA-SHA2-128s** (NIST FIPS 205). Las acciones sensibles requieren **ambas** firmas, payloads por dominio y un **nonce** creciente.

| | |
|---|---|
| **Producto** | Sav(e)IOTA — bóveda híbrida PQ para IOTA |
| **Estado** | PoC testnet · baseline `audit-baseline-2025-12-09` (congelación de código, **no** auditoría completada) |
| **Cadena** | IOTA Rebased (MoveVM), testnet |
| **Licencia** | MIT — [iota-pq-vault/LICENSE](./iota-pq-vault/LICENSE) |

### Novedades en v0.3.0

- **App Android (experimental).** Cada release de GitHub recibe un APK recién compilado (`saveiota-android-<version>-testnet.apk`) con sumas SHA-256; los APK de releases anteriores se eliminan. Ver [iota-pq-vault/mobile/README.md](./iota-pq-vault/mobile/README.md).
- **CI y cadena de suministro.** Cada pull request ejecuta los tests Move y los builds de CLI/UI; todas las GitHub Actions están fijadas a SHAs de commit; Dependabot propone actualizaciones.
- El paquete Move on-chain no cambia (0.2.0); solo CLI, UI y app pasan a 0.3.0.

### Novedades en v0.2.0

- **Bóveda compartida — la clave gas ya no es un punto único de fallo.** Las bóvedas nuevas son objetos compartidos: cualquier monedero gas puede enviar transacciones y solo las firmas híbridas (Ed25519 + SLH-DSA) las autorizan. Perder la clave gas ya no bloquea la bóveda, y quien rompa la clave gas (clásica) no puede congelarla. Las bóvedas de v0.1.0 siguen ligadas a su dirección gas — migre retirando a una bóveda nueva.
- **Retiros ~14× más baratos.** La verificación SLH-DSA usa ahora [fips205-move](https://github.com/alexsporn/fips205-move), optimizado en gas y probado con vectores NIST ACVP (integrado sin cambios, Apache-2.0): retiro ≈ **0,18 IOTA** en lugar de ≈ 2,58 IOTA. Claves y firmas sin cambios.
- Sigue siendo **híbrido y post-cuántico**: cada salida necesita ambas firmas. Sigue **sin auditar, solo testnet**. Detalles: [CHANGELOG.md](./CHANGELOG.md).

### Funciones

**On-chain (`PQVault`)**

- Bóveda solo `has key` — sin `public_transfer` ni comisiones de administrador  
- **Objeto compartido** (desde V2.1): cualquier monedero gas puede enviar transacciones — la autorización viene solo de las firmas híbridas; perder o filtrar la clave gas no puede congelar la bóveda  
- **Depósito** sin PQ; **retiro / stake / unstake / rotate_keys** con firma híbrida  
- **V2** con `chain_id`; bóvedas **V1** aún vaciables vía registro de época de publicación  
- Staking vía `iota_system`; verificación SLH-DSA mediante [fips205-move](https://github.com/alexsporn/fips205-move) integrado (optimizado en gas, probado con vectores NIST ACVP; ~0,18 IOTA por retiro)

**CLI y asistente local en navegador**

- Perfiles `.pqvault`, deploy/deposit/withdraw/stake, verificación cruzada con Move  
- Cuatro pasos: claves → gas/red → bóveda → operación (bridge de gas CLI)

### Dos claves (bóveda vs gas)

| | **Clave bóveda** (paso 1) | **Monedero gas** (paso 2) |
|--|---------------------------|---------------------------|
| **Uso** | Firmas híbridas para retiro / stake / unstake | Comisiones; **origen** de depósitos a la bóveda |
| **Pérdida** | Sin copia de seguridad, bóveda **inutilizable** | Nuevo monedero gas posible; copia de **bóveda** necesaria (bóvedas compartidas V2.1+; las anteriores siguen ligadas a la dirección gas creadora) |
| **Robo solo de esta clave** | Control total de la bóveda (+ gas) | Sin retiro; solo gas / depósitos |

El **ID del objeto bóveda** no es una dirección bancaria — el depósito usa `deposit` desde el monedero gas.

Detalles: [iota-pq-vault/README.md](./iota-pq-vault/README.md) · [SECURITY.md](./iota-pq-vault/SECURITY.md) · [docs/AUDIT_SCOPE.md](./iota-pq-vault/docs/AUDIT_SCOPE.md)

### App Android (experimental)

El mismo asistente funciona como app Android (Capacitor): claves y firmas se quedan en el teléfono; la firma post-cuántica tarda ~10–30 s. Los APK están en las [releases de GitHub](https://github.com/lohegrimmig/saveiota/releases). Solo testnet — detalles y compilación: [iota-pq-vault/mobile/README.md](./iota-pq-vault/mobile/README.md).

### Vista previa de la UI (sin instalar)

Capturas del asistente local ([galería](./iota-pq-vault/docs/screenshots/README.md)) — ver tabla en la sección en inglés.

### Inicio rápido

```bash
git clone https://github.com/lohegrimmig/saveiota.git
cd saveiota
npm run ui:start    # UI http://127.0.0.1:5173 + bridge :39281
```

```bash
cd iota-pq-vault/cli && npm install && npm run check:v2-ready
```

**No subir al repo:** `*.pqvault`, `.vault-mnemonic.local`, `.env`, claves privadas.

### Estructura

```text
saveiota/                  # Monorepo Sav(e)IOTA
├── package.json           # envoltorio npm run ui:*
└── iota-pq-vault/         # Move + CLI + UI + documentación
```

**CLI (npm):** [`@lohegrimmig/saveiota-cli`](./iota-pq-vault/docs/GITHUB_PACKAGES.md) en **GitHub Packages** — [Packages](https://github.com/lohegrimmig/saveiota/packages)

**Enlaces:** [README técnico](./iota-pq-vault/README.md) · [Seguridad](./iota-pq-vault/SECURITY.md) · [Migración V2](./iota-pq-vault/docs/V2_MIGRATION.md) · https://github.com/lohegrimmig/saveiota

---

<div align="center">

[↑ Language / Sprache / Idioma](#top)

</div>