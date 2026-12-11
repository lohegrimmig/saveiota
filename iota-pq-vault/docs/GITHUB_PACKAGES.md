# GitHub Packages — `@lohegrimmig/saveiota-cli`

Sav(e)IOTA CLI is published to the **GitHub npm registry**, not npmjs.com.

| | |
|---|---|
| **Package name** | `@lohegrimmig/saveiota-cli` |
| **Registry** | `https://npm.pkg.github.com` |
| **Source** | `iota-pq-vault/cli` in [saveiota](https://github.com/lohegrimmig/saveiota) |

This is **independent** of the **IOTA Move package** on testnet (`iota client publish`). GitHub Packages distributes Node/CLI binaries; chain bytecode is deployed separately.

## Consumer setup

See [cli/README.md](../cli/README.md). Minimum `.npmrc`:

```ini
@lohegrimmig:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=<GITHUB_PAT with read:packages>
```

Public repository: package visibility follows GitHub Packages settings (publish workflow uses `access: public`).

## Maintainer release

1. Bump `"version"` in `iota-pq-vault/cli/package.json` (semver).
2. Commit and push `main`.
3. Either:
   - **GitHub → Releases → New release** (tag e.g. `saveiota-cli-v0.1.1`) → triggers publish workflow, or
   - **Actions → Publish Sav(e)IOTA CLI → Run workflow** (uses current `package.json` version). If that version is already on GitHub Packages, the job skips `npm publish` and succeeds.
4. Verify under **GitHub profile → Packages** or repo **Packages** tab.

First publish: workflow must succeed once; until then the UI shows “No packages published”.

### Local dry-run (optional)

```bash
cd iota-pq-vault/cli
npm ci && npm run build
npm pack   # inspect tarball without publishing
```

To publish manually (PAT with `write:packages`):

```bash
npm publish
# NODE_AUTH_TOKEN must be set; registry from publishConfig in package.json
```

## Versioning

Align release tags with CLI semver for clarity, e.g. `saveiota-cli-v0.2.0`. The npm artifact version always comes from `package.json`.