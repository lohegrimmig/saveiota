# Sav(e)IOTA — Android app (experimental)

> **EXPERIMENTAL — NOT AUDITED. IOTA TESTNET ONLY. NO MAINNET FUNDS.**
> A phone is a weaker place for cold-storage keys than an offline computer. Use the app for
> testnet and convenience; keep larger amounts on a computer.

The app packages the same local vault UI as the desktop wizard (`../cli/ui`) with
[Capacitor](https://capacitorjs.com/). Everything runs on the phone: hybrid key derivation,
Ed25519 + SLH-DSA signing (in a Web Worker, ~10–30 s per post-quantum signature on a phone) and
transaction submission to the testnet RPC. There is no server.

## Get the APK

Every published GitHub release has the APK attached (built by
[`.github/workflows/android-apk.yml`](../../.github/workflows/android-apk.yml)):

| File | What it is |
|------|------------|
| `saveiota-<version>-testnet-debug.apk` | Always built. Debug-signed — fine for testnet trials. |
| `saveiota-<version>-testnet.apk` | Only if release-signing secrets are configured (see below). |
| `SHA256SUMS.txt` | Checksums — compare before installing. |

Install: download the APK on the phone, allow "Install unknown apps" for your browser/file
manager when Android asks, open the APK. Only install APKs from this repository's releases.

## Differences to the desktop wizard

- **Gas:** no IOTA CLI on the phone, so the CLI bridge and "CLI only" modes are hidden; gas is
  paid from a separate gas key entered in step 2 (keep only small testnet amounts on it).
- **`.pqvault` export:** "Create profile" opens the Android share sheet — save the encrypted file
  to Files, a USB drive or a password manager. The temporary copy in the app cache is deleted.
- **Loading a profile:** the file picker in step 1 works as on desktop.

## Hardening

- `FLAG_SECURE`: no screenshots, screen recording or recent-apps thumbnail of the app.
- `allowBackup="false"` + data-extraction rules: app data is excluded from cloud backup and
  device transfer.
- WebView debugging disabled, HTTPS app origin, no cleartext traffic, no extra permissions beyond
  `INTERNET`; the FileProvider only exposes the app cache (for sharing exported profiles).
- Same CSP and RPC allowlist as the desktop UI.
- A **debug** APK is debuggable over USB (`adb run-as` can read app data on a connected computer).
  Prefer the signed release APK once available.

## Build locally

Requirements: Node.js **24+**, JDK **21**, Android SDK (Android Studio or command-line tools).

```bash
cd iota-pq-vault/cli && npm ci
cd ../mobile && npm ci
npm run apk:debug        # builds ../cli/ui-dist, syncs, then ./gradlew assembleDebug
# -> android/app/build/outputs/apk/debug/app-debug.apk
```

Open in Android Studio: `npx cap open android`.

### Release signing (optional)

Create a keystore once and keep it **outside** the repository (`*.jks` / `*.keystore` are
git-ignored):

```bash
keytool -genkeypair -v -keystore saveiota-release.jks -alias saveiota -keyalg RSA -keysize 4096 -validity 10000
```

For CI, add these repository secrets: `SAVEIOTA_KEYSTORE_BASE64` (`base64 -w0 saveiota-release.jks`),
`SAVEIOTA_KEYSTORE_PASSWORD`, `SAVEIOTA_KEY_ALIAS`, `SAVEIOTA_KEY_PASSWORD`. Locally, set
`SAVEIOTA_KEYSTORE_FILE` plus the same three variables and run `npm run apk:release`.
Losing the keystore means future updates cannot be installed over the existing app.

## Versioning

`versionName` / `versionCode` come from `package.json` (`0.2.0` → code `2000`). Bump it together
with the Move package and CLI.
