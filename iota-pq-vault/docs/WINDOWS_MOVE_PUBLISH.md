# Move publish on Windows (Move.lock / EPERM)

On some Windows setups, `iota client publish` inside the git checkout fails with:

```text
Committing lock file … failed to persist temporary file: Zugriff verweigert (os error 5)
```

That is a **local write permission** issue (AV, sync clients, IDE locks), not a broken `Move.lock` in git.

## Recommended workflow

Keep **`move/Move.lock` in the repository** (reproducible builds + package upgrade lineage). Do **not** delete it to “fix” publish.

Use the staging helper from `cli/`:

```powershell
$env:IOTA_CLI = "C:\IOTA\saviota-v138\iota.exe"   # v1.38+ for testnet publish
cd iota-pq-vault\cli
npm run move:publish:testnet
```

What it does:

1. Copies `Move.toml`, `Move.lock`, `sources/`, `tests/` to a staging dir (default `C:\IOTA\iota-pq-publish-tmp`).
2. Runs `iota move build` + `iota client publish` there.
3. Copies **`Move.lock` back** into `move/` so you can commit it.

Optional env:

| Variable | Default | Purpose |
|----------|---------|---------|
| `IOTA_MOVE_PUBLISH_DIR` | `C:\IOTA\iota-pq-publish-tmp` | Staging path |
| `IOTA_CLI` | `iota` on PATH | CLI binary |
| `GAS_BUDGET` | `500000000` | Publish budget (nanos) |

Build only (no tx): `node scripts/publish-move-testnet.mjs --build-only`

## gRPC

IOTA CLI **v1.38+** needs testnet **gRPC** in `~/.iota/iota_config/client.yaml`:

```yaml
grpc: "https://grpc.testnet.iota.cafe:443"
```

JSON-RPC (`api.testnet…`) remains fine for the UI/SDK.

## After publish

1. Note **Package ID** from the script JSON output.
2. Add a row to `cli/src/vault-release-registry.ts` (see [VAULT_RELEASE_REGISTRY.md](./VAULT_RELEASE_REGISTRY.md)).
3. `git add move/Move.lock` if the lock changed.
4. Deploy vault + update docs (`V2_MIGRATION.md`, audit brief).

## Linux / macOS

The same script works; default staging is under the system temp directory. You can also publish directly from `move/` if the lock file commits without errors.