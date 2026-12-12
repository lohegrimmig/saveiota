# Versioning rule

Every change that ships (PR merged to `main`) must raise the version. Never reuse a version.
The size of the jump depends on how serious the change is. Format: `MAJOR.MINOR.PATCH`
(the Android `versionCode` is derived from it, see `iota-pq-vault/mobile/README.md`).

| Change | Jump | Example (from 0.3.0) |
|--------|------|----------------------|
| Small: fix, text, UI polish, docs-only code tweaks, dependency bump | PATCH +1 (≈ +0.01) | 0.3.1 |
| Medium: new feature, security hardening, behavior change | MINOR +1, PATCH reset (≈ +0.1) | 0.4.0 |
| Large: breaking change, new vault/Move package version, `.pqvault` format change, first audited/mainnet release | MAJOR +1, others reset (+1.00) | 1.0.0 |

Rules:
1. Bump in the same PR as the change, in `iota-pq-vault/mobile/package.json` and
   `iota-pq-vault/cli/package.json` (and the matching entries in both `package-lock.json`).
   The Move package version (`move/Move.toml`) only changes when the on-chain code changes.
2. Add an entry under the new version in `CHANGELOG.md`.
3. When unsure between two levels, take the higher one.
4. The release tag must equal the version (`v0.3.1`); the Android workflow fails otherwise.
