<div id="top"></div>

<div align="center">

# saveiota

**Hybrid post-quantum cold storage for IOTA Rebased (testnet)**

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

### Overview

This repository contains **`iota-pq-vault`**: a non-custodial on-chain vault combining **Ed25519** with **SLH-DSA-SHA2-128s** (NIST FIPS 205). Withdrawals, staking, unstaking, and key rotation require **both** signatures over domain-separated payloads and a monotonic **nonce**.

Everything runs **locally** on your machine (`127.0.0.1`) — no hosted keys, no telemetry, no cloud custody.

| | |
|---|---|
| **Target** | Research & prototype for PQ-aware self-custody on IOTA |
| **Chain** | IOTA Rebased (MoveVM), testnet |
| **License** | MIT — [iota-pq-vault/LICENSE](./iota-pq-vault/LICENSE) |

### Features

**On-chain (`PQVault`)**

- Hybrid vault object (`has key` only) — no `public_transfer`, no admin fees  
- **Deposit** without PQ verify; **withdraw / stake / unstake / rotate_keys** with Ed25519 + SLH-DSA  
- In-vault staking via `iota_system`; `ObjectTable` of `StakedIota`  
- Pure-Move SLH-DSA-SHA2-128s verifier (stateless, FIPS-205 aligned)

**CLI (local)**

- Hybrid key derivation, `.pqvault` encrypted profiles (Scrypt + XChaCha20-Poly1305)  
- Deploy, deposit, withdraw, stake, unstake; gas keystore helper scripts  
- Move unit tests (`npm run move:test`), TS ↔ Move cross-verify  

**Browser UI (local wizard)**

| Step | Purpose |
|------|---------|
| 1 Keys | `.pqvault` profile (default), CLI-only, or expert mnemonic |
| 2 Network | Testnet RPC allowlist, **CLI gas bridge** (key stays in IOTA CLI) |
| 3 Vault | Use existing vault ID **or** create once on-chain |
| 4 Operate | Deposit, withdraw, stake, unstake, gas balance, validator picker |

### Two keys (vault vs gas)

| | **Vault key** (step 1) | **Gas wallet** (step 2) |
|--|------------------------|-------------------------|
| **Purpose** | Hybrid signatures for withdraw / stake / unstake | Pay fees; **source** for deposits into the vault |
| **Loss** | Without backup, vault is **unusable** on-chain | New gas wallet OK if **vault** backup exists |
| **Theft of this key alone** | Full vault control (+ gas to send txs) | No withdraw; only gas / deposits |

The **vault object ID** is not a bank IBAN — deposits use the `deposit` transaction from your gas wallet.

Details: [iota-pq-vault/README.md](./iota-pq-vault/README.md), [SECURITY.md](./iota-pq-vault/SECURITY.md).

### Quick start

```bash
git clone https://github.com/lohegrimmig/saveiota.git
cd saveiota
npm run ui:start    # UI http://127.0.0.1:5173 + bridge :39281
```

```bash
cd iota-pq-vault/cli && npm install && npm run move:test
```

**Never commit:** `*.pqvault`, `.vault-mnemonic.local`, `.env`, private keys.

### Repository layout

```text
saveiota/
├── package.json           # npm run ui:* wrapper
└── iota-pq-vault/         # move/ + cli/ + docs
```

**Links:** [Technical README](./iota-pq-vault/README.md) · [Security](./iota-pq-vault/SECURITY.md) · https://github.com/lohegrimmig/saveiota

---

<a id="deutsch"></a>

## Deutsch

> **EXPERIMENTELL — NICHT KRYPTOGRAFISCH AUDITIERT.**  
> **NUR IOTA TESTNET / FORSCHUNG. KEIN MAINNET-GELD.**

### Überblick

Dieses Repository enthält **`iota-pq-vault`**: einen nicht-verwahrten On-Chain-Tresor mit **Ed25519** + **SLH-DSA-SHA2-128s** (NIST FIPS 205). Auszahlungen, Staking, Unstaking und Schlüssel-Rotation erfordern **beide** Signaturen über feste Payloads und eine **Nonce**.

Alles läuft **lokal** auf Ihrem Rechner (`127.0.0.1`) — keine Cloud-Schlüssel, keine Telemetrie.

| | |
|---|---|
| **Ziel** | Forschung & Prototyp für PQ-resistente Self-Custody auf IOTA |
| **Chain** | IOTA Rebased (MoveVM), Testnet |
| **Lizenz** | MIT — [iota-pq-vault/LICENSE](./iota-pq-vault/LICENSE) |

### Funktionen

**On-chain (`PQVault`)**

- Vault-Objekt nur `has key` — kein `public_transfer`, keine Vault-Gebühren  
- **Einzahlung** ohne PQ-Verify; **Auszahlung / Stake / Unstake / rotate_keys** mit Hybrid-Signatur  
- Staking im Vault über `iota_system`; `StakedIota` in `ObjectTable`  
- SLH-DSA-Verifikation rein in Move (stateless, FIPS-205)

**CLI (lokal)**

- Hybrid-Schlüssel, verschlüsselte **`.pqvault`**-Profile (Scrypt + XChaCha20-Poly1305)  
- Deploy, Deposit, Withdraw, Stake, Unstake; Gas-Keystore-Skripte  
- Move-Tests (`npm run move:test`), Cross-Verify TypeScript ↔ Move  

**Browser-UI (Assistent)**

| Schritt | Inhalt |
|---------|--------|
| 1 Schlüssel | `.pqvault` (Standard), nur CLI oder Experten-Mnemonic |
| 2 Netzwerk | Testnet-RPC (Allowlist), **CLI-Gas-Bridge** |
| 3 Tresor | Bestehende Vault-ID **oder** einmalig neu erstellen |
| 4 Betrieb | Ein-/Auszahlung, Stake/Unstake, Gas-Saldo, Validator-Liste |

### Zwei Schlüssel (Vault vs Gas)

| | **Vault-Schlüssel** (Schritt 1) | **Gas-Wallet** (Schritt 2) |
|--|----------------------------------|----------------------------|
| **Zweck** | Hybrid-Signatur für Auszahlung / Stake / Unstake | Gebühren; **Quelle** für Einzahlungen in den Tresor |
| **Verlust** | Ohne Backup Tresor **nicht steuerbar** | Neue Gas-Wallet möglich; **Vault-Backup** nötig |
| **Nur dieser Key gestohlen** | Volle Vault-Kontrolle (+ Gas) | Keine Auszahlung; nur Gas / Einzahlungen |

Die **Vault-Objekt-ID** ist **keine** Überweisungsadresse — Einzahlung per `deposit` aus der Gas-Wallet.

Details: [iota-pq-vault/README.md](./iota-pq-vault/README.md), [SECURITY.md](./iota-pq-vault/SECURITY.md).

### Schnellstart

```bash
git clone https://github.com/lohegrimmig/saveiota.git
cd saveiota
npm run ui:start    # UI http://127.0.0.1:5173 + Bridge :39281
```

```bash
cd iota-pq-vault/cli && npm install && npm run move:test
```

**Nicht committen:** `*.pqvault`, `.vault-mnemonic.local`, `.env`, Private Keys.

### Struktur

```text
saveiota/
├── package.json           # npm run ui:* Wrapper
└── iota-pq-vault/         # move/ + cli/ + Dokumentation
```

**Links:** [Technische README](./iota-pq-vault/README.md) · [Sicherheit](./iota-pq-vault/SECURITY.md) · https://github.com/lohegrimmig/saveiota

---

<a id="español"></a>

## Español

> **EXPERIMENTAL — NO AUDITADO CRIPTOGRÁFICAMENTE.**  
> **SOLO IOTA TESTNET / INVESTIGACIÓN. NO USE FONDOS DE MAINNET.**

### Resumen

Este repositorio incluye **`iota-pq-vault`**: una bóveda on-chain no custodial que combina **Ed25519** con **SLH-DSA-SHA2-128s** (NIST FIPS 205). Retiros, staking, unstaking y rotación de claves exigen **ambas** firmas sobre payloads separados por dominio y un **nonce** creciente.

Todo se ejecuta **en local** en su equipo (`127.0.0.1`) — sin claves en la nube ni telemetría.

| | |
|---|---|
| **Objetivo** | Investigación y prototipo de autocustodia resistente a PQ en IOTA |
| **Cadena** | IOTA Rebased (MoveVM), testnet |
| **Licencia** | MIT — [iota-pq-vault/LICENSE](./iota-pq-vault/LICENSE) |

### Funciones

**On-chain (`PQVault`)**

- Objeto bóveda solo `has key` — sin `public_transfer`, sin comisiones de administrador  
- **Depósito** sin verificación PQ; **retiro / stake / unstake / rotate_keys** con firma híbrida  
- Staking en la bóveda vía `iota_system`; `StakedIota` en `ObjectTable`  
- Verificador SLH-DSA en Move puro (stateless, alineado con FIPS-205)

**CLI (local)**

- Claves híbridas, perfiles **`.pqvault`** cifrados (Scrypt + XChaCha20-Poly1305)  
- Desplegar, depositar, retirar, stake, unstake; scripts con keystore de gas  
- Tests Move (`npm run move:test`), verificación cruzada TS ↔ Move  

**UI en navegador (asistente local)**

| Paso | Contenido |
|------|-----------|
| 1 Claves | Perfil `.pqvault` (predeterminado), solo CLI o mnemónico experto |
| 2 Red | RPC testnet (lista permitida), **bridge de gas CLI** |
| 3 Bóveda | ID existente **o** crear una vez on-chain |
| 4 Operación | Depósito, retiro, stake, unstake, saldo gas, lista de validadores |

### Dos claves (bóveda vs gas)

| | **Clave bóveda** (paso 1) | **Monedero gas** (paso 2) |
|--|---------------------------|---------------------------|
| **Uso** | Firmas híbridas para retiro / stake / unstake | Comisiones; **origen** de depósitos a la bóveda |
| **Pérdida** | Sin copia de seguridad, bóveda **inutilizable** | Nuevo monedero gas posible; copia de **bóveda** necesaria |
| **Robo solo de esta clave** | Control total de la bóveda (+ gas) | Sin retiro; solo gas / depósitos |

El **ID del objeto bóveda** no es una dirección bancaria — el depósito usa la transacción `deposit` desde el monedero gas.

Detalles: [iota-pq-vault/README.md](./iota-pq-vault/README.md), [SECURITY.md](./iota-pq-vault/SECURITY.md).

### Inicio rápido

```bash
git clone https://github.com/lohegrimmig/saveiota.git
cd saveiota
npm run ui:start    # UI http://127.0.0.1:5173 + bridge :39281
```

```bash
cd iota-pq-vault/cli && npm install && npm run move:test
```

**No subir al repo:** `*.pqvault`, `.vault-mnemonic.local`, `.env`, claves privadas.

### Estructura

```text
saveiota/
├── package.json           # envoltorio npm run ui:*
└── iota-pq-vault/         # move/ + cli/ + documentación
```

**Enlaces:** [README técnico](./iota-pq-vault/README.md) · [Seguridad](./iota-pq-vault/SECURITY.md) · https://github.com/lohegrimmig/saveiota

---

<div align="center">

[↑ Language / Sprache / Idioma](#top)

</div>