# Vault release registry (long-term drain)

Each **published** PQ-Vault package on testnet (later mainnet) is recorded in:

`cli/src/vault-release-registry.ts`

The UI shows these as **“Vault created around (publish era)”** so users can match an old vault to the correct **package id** and **signing layout (V1/V2)** even years later.

## Entries

Newest first. Field order matches `VAULT_RELEASES` in `cli/src/vault-release-registry.ts`.

### `testnet-v2-shared-fips205-2026-12`

- network: `testnet`
- publishedOn: `2026-12-11`
- packageId: `0xd23994734585396ec2e5786a76e5ba25ae342c1caa9db3b5c71294fd3289acfb`
- layoutVersion: `2`
- exampleVaultId: `0x6269bfc4ce84ab3408963c5cd14caa657117cb7f17cd4ec865952459c6129c26`
- label: 0.2.0 shared vault, fips205-move verifier

### `testnet-v2-chain-id-2025-12`

- network: `testnet`
- publishedOn: `2025-12-09`
- packageId: `0x0114ab53c95bc8b147b6fe5f756e85ff20febf08c47a92bd2616554c05017279`
- layoutVersion: `2`
- drainOnly: `true`
- exampleVaultId: `0xabc10ba89c930a8f008b771e6e8ee4b4c3c890e600766450508181b061b8fbbe`
- label: V2 with chain_id (protocol 42 prep)

### `testnet-v1-initial-2025-11`

- network: `testnet`
- publishedOn: `2025-11-15`
- packageId: `0x754fdf30eb96541af04943c4d4d5a90a4d6598b4d9a8de029e49c1b46a65bc06`
- layoutVersion: `1`
- drainOnly: `true`
- exampleVaultId: `0x0169c77441ca45524d0486eeb7a7ab6d4a9d0401851b29b18f029534c14a9b36`
- label: V1 initial PoC (no chain_id)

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