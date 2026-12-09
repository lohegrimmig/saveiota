# Security — iota-pq-vault (local UI & CLI)

This project is an **experimental testnet PoC**, not a hardened production wallet.

## Threat model (what we defend against)

| Threat | Mitigation |
|--------|------------|
| **Malicious remote UI** | UI is served from `127.0.0.1` (Vite) or your built `ui-dist/`; do not use unknown copies from the internet. |
| **XSS in the UI** | CSP in `ui/index.html`; logs via `textContent` + `sanitizeLogLine`; no `innerHTML` for user data. |
| **Exfiltration via RPC** | `assertSafeRpcUrl()` — only `*.testnet.iota.cafe` or localhost. |
| **Malicious bridge callers** | Bridge binds **localhost only**; requires valid `Origin` (port 5173/4173); rate limit; **no gas key over HTTP** (sign-only). |
| **Wrong chain RPC on bridge** | Bridge re-validates RPC allowlist before signing. |
| **Oversized / JSON bombs** | Bridge max body 512 KiB; tx blob cap 256 KiB. |
| **Clickjacking** | `frame-ancestors 'none'`. |
| **Supply-chain (npm)** | Pin lockfile; run `npm audit`; prefer `npm ci` for releases. |

## What we cannot fully prevent

- **Malware on your PC** — keyloggers, clipboard sniffers, compromised browsers.
- **User pastes secrets into chat, email, or fake sites** — education + offline backup (`.pqvault` or mnemonic in expert mode only).
- **“Remember session” in the browser** — optional `sessionStorage` (may store mnemonic or encrypted profile bytes); anyone with access to the machine can read it. Use **Sitzung löschen** when done. Prefer **`.pqvault`** over expert mnemonic; re-enter passphrase after restore.
- **Separate gas key pasted into the UI** — key material exists in browser RAM briefly; prefer **CLI bridge** mode.
- **Social engineering** — no substitute for user caution.

## CLI bridge (`npm run ui:bridge`)

- Listens on `127.0.0.1:39281` only.
- `GET /api/gas-address` — address only.
- `POST /api/sign-and-execute` — builds/signs **your** transaction bytes with the **IOTA CLI keystore**; private key is not returned to the page.
- Does **not** validate Move call targets (you trust the local UI you run). For higher assurance, only use the UI from this repository after reviewing the source.

## On-chain security (vault)

- Vault objects are `has key` only (not `store`) — no `public_transfer` griefing.
- Since V2.1 vaults are **shared objects**: the (classical Ed25519) gas address that created the vault has **no** special authority. Losing the gas key does not freeze the vault, and an attacker who recovers it (e.g. via a future quantum computer, since its public key is exposed on-chain) cannot hold the vault hostage. Signed payloads bind vault id, chain id, recipient/amount and nonce, so a relayed or front-run copy of a signed transaction has exactly the same effect.
- Trade-off: shared objects go through consensus (slightly higher latency/gas than owned objects), and anyone can submit (failing) transactions against the vault — this costs the attacker gas and changes no state.
- Vaults created **before V2.1** stay address-owned: if their creating gas key is lost they are frozen. Migrate by withdrawing into a new V2.1 vault while you still control that key.
- Funds leave only via hybrid-signed `withdraw` / `stake` / `unstake` / `rotate_keys`.
- Smart contract **not audited** — testnet research only.

## Reporting

This is a public PoC without a formal bug bounty. Open a GitHub issue with reproduction steps for security-relevant bugs in **local tooling** (do not include real mnemonics or private keys).