# Smart Accounts pack — integration (P0/P1)

**Pack overview:** [SMART_ACCOUNTS_UPDATE_PACK.md](./SMART_ACCOUNTS_UPDATE_PACK.md)  
**Prerequisite:** [V2_MIGRATION.md](./V2_MIGRATION.md) completed on target network.

## Enable in UI

- URL: `http://127.0.0.1:5173/?smartAccount=1`  
- Or in devtools: `localStorage.setItem('iota_pq_vault_smart_account', '1'); location.reload();`

Step 2 shows the **Smart Account (experimental)** panel.

## CLI smoke

```bash
cd iota-pq-vault/cli
npm run smoke:smart-account
```

Uses JSON-RPC `iotax_getSmartAccounts` when the node exposes it (v1.38+ / Devnet with flags). On testnet **before** SA indexing is live, the script reports **skipped** with guidance.

## Publish SA Move pack (optional metadata module)

```bash
npm run move:build:sa-pack
cd ../move/smart_accounts_pack
iota client publish --gas-budget 200000000
```

Record package ID in env `IOTA_PQ_VAULT_SA_PACKAGE_ID` (future PTB helpers).

## Devnet (when `enable_smart_accounts` is on)

1. Point RPC to Devnet in UI (must pass `assertSafeRpcUrl` — extend allowlist locally if Foundation provides a stable devnet host).
2. Create / fund a Smart Account per IOTA framework docs.
3. Use SA address as **gas sender**; keep **hybrid PQ signing** for `pq_vault::withdraw` unchanged.

## Out of scope in P1

- Builtin Move authenticators for Ed25519 (Option B)  
- `ClaimAccount` flows (Option C)