# Sav(e)IOTA — Android app (experimental)

> **EXPERIMENTAL — NOT AUDITED. IOTA TESTNET ONLY. NO MAINNET FUNDS.**
> A phone is a weaker place for cold-storage keys than an offline computer. Use the app for
> testnet and convenience; keep larger amounts on a computer.

The app packages the same local vault UI as the desktop wizard (`../cli/ui`) with
[Capacitor](https://capacitorjs.com/). Everything runs on the phone: hybrid key derivation,
Ed25519 + SLH-DSA signing (in a Web Worker, ~10–30 s per post-quantum signature on a phone) and
transaction submission to the testnet RPC. There is no server.

## Get the APK

[`.github/workflows/android-apk.yml`](../../.github/workflows/android-apk.yml) builds the APK
from the release tag whenever a GitHub release is published and attaches it to that release.
When the new release is the latest stable one, the APKs on all **older** releases are deleted,
so only the current release offers a download (other release assets are left alone). A manual
run (*Actions → Android APK → Run workflow*, with a tag) rebuilds and re-attaches the APK for an
existing release. The release fails early if `mobile/package.json`'s version does not match the
tag.

| File | What it is |
|------|------------|
| `saveiota-android-<version>-testnet.apk` | Release-signed with the project key (when the signing secrets are set — recommended). |
| `saveiota-android-<version>-testnet-debug.apk` | Fallback when no signing secrets exist. Testnet trials only (see below). |
| `saveiota-android-SHA256SUMS.txt` | SHA-256 of the APK and the signing certificate's SHA-256. |

Install: download the APK on the phone, allow "Install unknown apps" for your browser/file
manager when Android asks, open the APK. Only install APKs from this repository's releases.

### Is the APK safe?

- **Release-signed APK (recommended):** signed with one long-lived project key. Android only
  installs updates signed with the same key, so a tampered or foreign APK cannot replace the
  installed app. Verify the certificate before the first install:
  `apksigner verify --print-certs saveiota-android-<version>-testnet.apk` must show
  **certificate SHA-256 digest** `<to be published here after the release key is created>`.
- **Debug-signed fallback:** the signing key is generated fresh by every CI run, so the app cannot
  be updated in place (uninstall first, which clears app data — keep your `.pqvault` backup), the
  signer cannot be verified, and debug builds are readable over USB (`adb run-as`). Testnet only.
- The checksum file sits in the same release as the APK: it detects broken downloads, not a
  compromised release. The certificate fingerprint above is the real authenticity check.
- The app contains all of its code (no remote code loading) and is built by GitHub Actions from
  the tagged source. The project is **not audited**.

## Differences to the desktop wizard

- **Wizard layout:** six pages with a "Step x of 6" progress bar instead of one long form (Welcome, Access, Gas wallet, Network, Vault, Actions).
- **Gas:** no IOTA CLI on the phone, so the CLI bridge and "CLI only" modes are hidden. Gas is
  paid from a separate gas wallet that is stored inside your encrypted `.pqvault` profile and
  loaded automatically on unlock — no key to type. Profiles made before 0.4.0 get one via
  "Create gas wallet in profile" in step 2 (keep only small testnet amounts on it).
- **`.pqvault` export:** "Create profile" opens the Android share sheet — save the encrypted file
  to Files, a USB drive or a password manager. The temporary copy in the app cache is deleted.
- **Loading a profile:** the file picker in step 1 works as on desktop.

## Hardening

- `FLAG_SECURE`: no screenshots, screen recording or recent-apps thumbnail of the app.
- `allowBackup="false"` + data-extraction rules: app data is excluded from cloud backup and
  device transfer.
- WebView debugging disabled, HTTPS app origin, no cleartext traffic, no extra permissions beyond
  `INTERNET`; the FileProvider only exposes the app cache (for sharing exported profiles).
- Auto-lock: keys, profile and gas key are wiped from memory after 60 s in the background or 5 min without interaction; "Remember session" never stores a mnemonic in the app; copied addresses/IDs are cleared from the clipboard after 60 s; password and key fields disable keyboard autocorrect/learning.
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

Every change raises the version — see [VERSIONING.md](../../VERSIONING.md).

`versionName` / `versionCode` come from `package.json` (`0.3.0` → code `3000`). Bump it together
with the Move package and CLI.
