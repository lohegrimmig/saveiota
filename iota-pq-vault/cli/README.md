# @lohegrimmig/saveiota-cli

**Sav(e)IOTA — hybrid vault for IOTA: Ed25519 + post-quantum, local. Testnet first — mainnet after audit.**

Command-line tools (hybrid Ed25519 + SLH-DSA vault).  
Full product docs: [saveiota README](../../README.md) · [technical package README](../README.md).

> Experimental, not audited. Testnet only.

## Install from GitHub Packages

1. Create a GitHub [personal access token](https://github.com/settings/tokens) with **`read:packages`** (classic) or packages read for fine-grained tokens.

2. In your project or home directory, add to `.npmrc`:

```ini
@lohegrimmig:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=YOUR_GITHUB_TOKEN
```

3. Install:

```bash
npm install @lohegrimmig/saveiota-cli
```

Or global:

```bash
npm install -g @lohegrimmig/saveiota-cli
```

## Binaries

After install, these commands are on your `PATH` (global) or in `node_modules/.bin` (local):

| Command | Purpose |
|---------|---------|
| `saveiota-keygen` | Hybrid key generation |
| `saveiota-deploy-vault` | Create vault on testnet |
| `saveiota-deposit` | Deposit into vault |
| `saveiota-withdraw` | Withdraw (hybrid signatures) |
| `saveiota-stake` | Stake / unstake from vault |
| `saveiota-cross-verify` | TS ↔ Move SLH-DSA cross-check |
| `saveiota-check-toolchain` | RPC protocol / SDK check |
| `saveiota-check-v2-ready` | Pre-publish regression bundle |

Keystore helper scripts (`deposit-gas-keystore.mjs`, etc.) ship under `node_modules/@lohegrimmig/saveiota-cli/scripts/` when installed from the published tarball.

## Configuration

Copy [`.env.example`](.env.example) to `.env` and set `IOTA_PQ_VAULT_*` variables. See [vault-release-registry.ts](src/vault-release-registry.ts) for package IDs and publish eras.

## Develop from git (no registry)

```bash
cd iota-pq-vault/cli && npm ci && npm run check:v2-ready
```

## Publishing (maintainers)

Releases: create a [GitHub Release](https://github.com/lohegrimmig/saveiota/releases) — the workflow publishes matching `version` from `package.json`.  
Or run **Actions → Publish Sav(e)IOTA CLI → Run workflow** after bumping `version` in `package.json`.

See [docs/GITHUB_PACKAGES.md](../docs/GITHUB_PACKAGES.md).