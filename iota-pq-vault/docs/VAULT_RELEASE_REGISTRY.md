# Vault release registry (long-term drain)

Each **published** PQ-Vault package on testnet (later mainnet) is recorded in:

`cli/src/vault-release-registry.ts`

The UI shows these as **“Vault created around (publish era)”** so users can match an old vault to the correct **package id** and **signing layout (V1/V2)** even years later.

## When to add a row

After every `iota client publish` that operators expect real users to rely on:

1. Append a new entry at the **top** of `VAULT_RELEASES` (newest first).
2. Set `publishedOn` (UTC, approximate is fine).
3. Set `packageId`, `layoutVersion` (1 or 2), `network`.
4. Mark older lines `drainOnly: true` if no new vaults should be created there.
5. Optional `exampleVaultId` for demos / UI defaults on the **latest** release only.
6. Run `npm run typecheck` in `cli/`.

## What must stay on-chain for 10-year drains

- The **package bytecode** must remain on the ledger (normal for published packages).
- This repo must keep **matching off-chain signers** (`payloads-v1.ts`, `payloads.ts` V2, …).
- The registry row must not be deleted — archive with `drainOnly` instead.

## CLI

Optional env when the RPC object is incomplete:

```bash
export IOTA_PQ_VAULT_ERA_SLUG=testnet-v1-initial-2025-11
```

Slugs are defined in the registry file.

## Auto vs manual era

| Mode | Behavior |
|------|-----------|
| **Auto** | Package + layout from vault object after **Refresh vault** |
| **Manual era** | Sets package id; cross-checked against on-chain type on withdraw/stake |

Prefer **auto** when RPC returns the full object. Manual era helps when the user remembers “~Nov 2025” but had the wrong default package in the UI.