# UI screenshots (Sav(e)IOTA local wizard)

Static previews of the **local browser UI** (`127.0.0.1`) — no install required to see layout and copy.

| File | Step |
|------|------|
| [ui-overview-step-01-keys-en.png](./ui-overview-step-01-keys-en.png) | 1 Keys (English) |
| [ui-overview-step-01-keys-de.png](./ui-overview-step-01-keys-de.png) | 1 Keys (Deutsch) |
| [ui-step-02-network-en.png](./ui-step-02-network-en.png) | 2 Network & gas |
| [ui-step-03-vault-en.png](./ui-step-03-vault-en.png) | 3 Vault on-chain |
| [ui-step-04-operate-en.png](./ui-step-04-operate-en.png) | 4 Operate |

Regenerate after UI changes:

```bash
cd iota-pq-vault/cli
npm ci
npx playwright install chromium
npm run ui:screenshots
```

Screenshots use a local dev server (default port **5199**); no bridge, no real keys.