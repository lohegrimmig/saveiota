# Changelog — Sav(e)IOTA

All notable changes. Versions apply to the Move package (`iota-pq-vault/move/Move.toml`)
and the CLI (`@lohegrimmig/saveiota-cli`).

## [Unreleased]

## [0.5.1] — Clear errors for wrong profile

### Fixed
- Withdraw/stake/unstake now check before signing that the unlocked profile's Ed25519 key matches the vault's key on chain, and show a plain-language message instead of `MoveAbort ... 8` (EInvalidEd25519). Common abort codes (4, 5, 8, 9, 10) are explained.

## [0.5.0] — Step-by-step wizard on phones

### Changed
- Phone / Android app: the UI is now a wizard with one short page at a time and a visible progress ("Step 2 of 6"): Welcome, Access, Gas wallet, Network, Vault, Actions. Each page explains itself in one or two sentences, "Next" is disabled until the page's prerequisite is met (profile open, vault ID set), the log moved to a sheet plus a short toast. Desktop UI unchanged.

## [0.4.0] — Gas wallet in profile, phone card layout

### Added
- Gas wallet inside the encrypted `.pqvault` profile (optional field, old profiles still work). New profiles get one automatically; unlocking loads it into the gas field, so no private key has to be typed. Existing profiles can be upgraded with "Create gas wallet in profile" (re-exports the file — replace your backup).
- Crypto test covers the gas-wallet round trip.

### Changed
- Phone layout: compact header, step strip, every field group as a card, back/next buttons pinned at the bottom, desktop-only hints hidden.

## [0.3.1] — Android hardening

### Added
- Android app: auto-lock (60 s in background / 5 min idle), clipboard auto-clear, no mnemonic in session storage, keyboard hardening on secret fields.
- `VERSIONING.md`: every change raises the version; the jump depends on severity.

### Changed
- Dependencies: `@noble/post-quantum` 0.6 → 0.8, `@noble/ciphers` 1.3 → 2.5, `@scure/bip32`
  1.7 → 2.5, `@scure/bip39` 1.6 → 2.5, `vite` 6 → 8 (build only); GitHub Actions on their
  current major versions. The v2 packages only export `.js` subpaths, so the imports
  `@scure/bip39/wordlists/english.js` and `@noble/ciphers/chacha.js` changed.
- Key derivation, signatures and the `.pqvault` format are unchanged: existing mnemonics,
  profiles and vaults keep working.

### Added
- Crypto known-answer test (`npm run crypto-vectors`, also in CI): derives keys from the
  public BIP-39 test mnemonic, signs a fixed payload and decrypts a `.pqvault` profile made
  with the previous dependencies, and fails if any byte changes. This guards future
  dependency updates (e.g. Dependabot) against silently breaking existing vaults.

## [0.3.0] — unreleased

First release with an Android APK attached. The on-chain Move package is unchanged
(still the 0.2.0 testnet package); only the CLI, UI and app versions move to 0.3.0.

### Added
- **Android app (Android step 2, experimental).** Capacitor project in `iota-pq-vault/mobile/`
  packaging the vault UI; `.pqvault` export via the Android share sheet; hardened manifest
  (`FLAG_SECURE`, no backup, no cleartext, cache-only FileProvider). The `Android APK` workflow
  builds a debug APK on pull requests and attaches APKs to published releases (optional release
  signing via repository secrets). See `iota-pq-vault/mobile/README.md`.
- UI: safe-area padding for edge-to-edge display; trust hint mentions the release-built app.
- `Android APK` workflow: on every published release the APK is built from the tag and attached;
  APKs on older releases are deleted when the new release is the latest stable one. Releases use
  the release-signed APK when the signing secrets exist (stable key, in-place updates) and record
  the signing certificate SHA-256; the version must match the tag; manual re-run per tag; pull
  requests also test the minified release build with a throwaway key.
- **CI workflow** (`.github/workflows/ci.yml`) on every pull request and push to `main`: Move unit
  tests (79, incl. NIST ACVP vectors) with IOTA CLI v1.38.1-rc, build with the pinned publish
  manifest, CLI typecheck + build, SLH-DSA cross-verify, local UI build.

### Security
- All GitHub Actions are pinned to full commit SHAs (version noted in a comment), and checkouts
  no longer keep the workflow token in the git config (`persist-credentials: false`). The
  workflow that signs and publishes APKs no longer follows a movable tag.
- Dependabot (`.github/dependabot.yml`) opens weekly update PRs for the Actions and the npm
  dependencies of the CLI/UI and the Android app; CI checks each of them.
- Dev dependency `playwright` updated to 1.66 (GHSA-7mvr-c777-76hp: browser download without
  TLS certificate check). Playwright is only used for screenshots and is not shipped.

### Changed
- CLI (`@lohegrimmig/saveiota-cli`) and Android app version 0.3.0 (app `versionCode` 3000).
  The Android APK workflow requires the app version to match the release tag, so the release
  for this version must be tagged `v0.3.0`.

## [0.2.1] — 2026-12-11

### Added
- **Mobile-ready UI (Android step 1).** SLH-DSA signing, hybrid key derivation and `.pqvault`
  scrypt encryption/decryption run in a Web Worker (`cli/ui/crypto-worker.ts`), so the page stays
  responsive; a progress overlay shows the elapsed time (signing takes seconds on a computer and
  up to ~30 s on a phone).
- On phones (Android/iOS user agent) the CLI-only options (IOTA CLI bridge, "CLI only" key mode)
  are hidden and gas defaults to a separate in-browser key.

### Fixed
- Creating or unlocking a `.pqvault` profile in the browser UI failed with
  `Buffer is not defined` (Node-only API in `keys.ts` / `vault-keystore.ts`); replaced with
  portable helpers in `cli/src/bytes.ts`. Existing `.pqvault` files stay compatible.
- The vault's package was read without the RPC `showType` option, so the UI and CLI silently used
  the package of the selected "era" instead of the vault's real package (wrong-package errors on
  withdraw/stake, and the package field never auto-filled on refresh).
- The UI log replaced typographic punctuation (—, …) with `?`.

### Changed
- The CLI registry records the published 0.2.0 testnet package and its shared vault.

## [0.2.0] — 2026-12-11

### Changed
- **Shared vault object.** `create_vault` now calls `transfer::share_object` instead of
  transferring the vault to the creating gas address. Authority over the vault comes only
  from the hybrid Ed25519 + SLH-DSA signatures; the transaction sender has none.
  - Fixes: losing the gas key permanently froze the vault (contradicting the README).
  - Fixes: an attacker who recovered the classical gas key (e.g. with a future quantum
    computer) could hold the vault hostage.
  - Trade-off: shared objects go through consensus (slightly higher latency).
- **SLH-DSA verifier replaced** by [fips205-move](https://github.com/alexsporn/fips205-move)
  @ `29cd503` (Alexander Sporn, Apache-2.0), vendored unmodified under
  `iota-pq-vault/move/sources/fips205/`. The in-house `slh_dsa_sha2_128s.move` was removed.
  - Withdraw gas: ~2.576 IOTA → **~0.176 IOTA** (localnet end-to-end measurement).
  - Adds the upstream NIST ACVP test vectors (79 Move tests in total).
  - Signing format unchanged (FIPS 205 pure mode, empty context): existing keys and
    CLI signatures remain valid.

### Fixed
- `cli/scripts/move-test.mjs` never deleted its `Move.toml` backup, so every test run
  silently reverted later edits to `Move.toml`.

### Migration
- Vaults created with **0.1.0** remain address-owned and keep using the old package and
  verifier. Create a new vault with the 0.2.0 package, unstake positions, withdraw from the
  old vault and deposit into the new one, while you still hold the old gas key.
- The 0.2.0 package must be published to testnet before use (not part of this release).

### Security
- Still hybrid: every outflow (`withdraw`, `stake_from_vault`, `unstake_to_vault`,
  `rotate_keys`) requires **both** signatures.
- Still **not audited**. The audit scope now includes ~1,200 LOC of vendored fips205-move.

## [0.1.0]
- Initial testnet PoC: hybrid Ed25519 + SLH-DSA-SHA2-128s vault, V2 payloads with
  `chain_id`, in-vault staking, CLI and local UI.
