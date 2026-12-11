# Changelog — Sav(e)IOTA

All notable changes. Versions apply to the Move package (`iota-pq-vault/move/Move.toml`)
and the CLI (`@lohegrimmig/saveiota-cli`).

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
