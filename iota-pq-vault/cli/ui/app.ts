import { IotaClient } from '@iota/iota-sdk/client';
import { Ed25519Keypair } from '@iota/iota-sdk/keypairs/ed25519';
import { Transaction } from '@iota/iota-sdk/transactions';
import { generateMnemonic, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { IOTA_ED25519_PATH } from '@cli/keys.js';
import {
  addGasWalletAsync,
  createEncryptedVaultProfileAsync,
  decryptVaultProfileAsync,
  deriveHybridKeysAsync,
  dualSignAsync,
} from './pq-crypto.js';
import { fetchChainIdBytes } from '@cli/chain-id.js';
import { fetchNetworkStatus, vaultHasChainIdField } from '@cli/network-status.js';
import {
  formatReleaseOptionLabel,
  findReleaseByPackageId,
  findReleaseBySlug,
  latestRelease,
  releasesForNetwork,
} from '@cli/vault-release-registry.js';
import {
  assertPackageMatchesVault,
  buildStakePayload,
  buildUnstakePayload,
  buildWithdrawPayload,
  packageIdFromVaultType,
  releaseHintFromEraSlug,
  resolveVaultOperation,
} from '@cli/vault-operation.js';
import { signAndExecute } from './execute.js';
import { IS_NATIVE_APP, saveFileNative } from './native.js';
import { fetchActiveValidatorOptions } from './validators.js';
import { initWizard } from './wizard.js';
import {
  assertIotaAddress,
  assertIotaPrivateKey,
  assertObjectId,
  assertPackageId,
  assertSafeRpcUrl,
  sanitizeLogLine,
} from './security.js';
import { initSmartAccountPanel, publicKeyHexFromEd25519Keypair } from './smart-account.js';
import { applyI18n, getLocale, initI18n, onLocaleChange, t } from './i18n.js';

initI18n();

const MODULE = 'pq_vault';
const IOTA_TYPE = '0x2::iota::IOTA';
const NANOS = 1_000_000_000n;
const VAULT_NETWORK = 'testnet' as const;
const LATEST_RELEASE = latestRelease(VAULT_NETWORK);
const DEFAULT_PACKAGE = LATEST_RELEASE.packageId;
const DEFAULT_VAULT = LATEST_RELEASE.exampleVaultId ?? '';
const DEFAULT_SYSTEM_STATE =
  '0x0000000000000000000000000000000000000000000000000000000000000005';
const BRIDGE = 'http://127.0.0.1:39281';
const STORAGE_KEY = 'iota_pq_vault_ui_v1';
/** Phones have no local IOTA CLI and cannot reach the 127.0.0.1 bridge. */
const IS_MOBILE = IS_NATIVE_APP || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

let bridgeReady = false;
let bridgeGasAddress: string | null = null;
let validatorsLoaded = false;
let sessionKeys: import('@cli/keys.js').HybridKeyMaterial | null = null;
let loadedProfileBlob: Uint8Array | null = null;

type VaultKeyMode = 'profile' | 'cli' | 'expert';

function log(line: string) {
  const el = $('log');
  el.textContent = `${new Date().toLocaleTimeString()}  ${sanitizeLogLine(line)}\n${el.textContent ?? ''}`;
}

function formatGasIota(nanos: bigint): string {
  const whole = nanos / NANOS;
  const frac = nanos % NANOS;
  const fracStr = frac.toString().padStart(9, '0').replace(/0+$/, '');
  return fracStr ? `${whole}.${fracStr}` : `${whole}`;
}

function setGasBalanceDisplay(text: string, state: 'off' | 'ok' | 'warn' = 'ok') {
  $('gas-balance-value').textContent = text;
  $('gas-balance-value-step4').textContent = text;
  const pill = $('pill-gas-balance');
  pill.textContent = text.length > 12 ? `${text.slice(0, 10)}…` : text;
  pill.dataset.state = state;
}

async function refreshGasWalletBalance() {
  const raw = $('gas-address-value').textContent?.trim();
  if (!raw?.startsWith('0x')) {
    setGasBalanceDisplay('—', 'off');
    return;
  }
  try {
    const owner = assertIotaAddress(raw, t('label.gasAddress'));
    const bal = await client().getBalance({ owner });
    const total = BigInt(bal.totalBalance);
    const iota = formatGasIota(total);
    setGasBalanceDisplay(`${iota} IOTA`, total > 0n ? 'ok' : 'warn');
  } catch (e) {
    setGasBalanceDisplay(t('common.error'), 'warn');
    log(`${t('log.gasBalance')} ${(e as Error).message}`);
  }
}

function setGasAddressDisplay(address: string | null) {
  if (gasMode() === 'bridge') bridgeGasAddress = address;
  else if (!address) bridgeGasAddress = null;
  const show = Boolean(address);
  $('gas-address-box').classList.toggle('hidden', !show);
  $('gas-address-box-step4').classList.toggle('hidden', !show);
  if (address) {
    $('gas-address-value').textContent = address;
    $('gas-address-value-step4').textContent = address;
    void refreshGasWalletBalance();
  } else {
    setGasBalanceDisplay('—', 'off');
  }
}

async function refreshGasAddressDisplay() {
  const mode = gasMode();
  if (mode === 'bridge') {
    if (bridgeGasAddress) setGasAddressDisplay(bridgeGasAddress);
    return;
  }
  try {
    if (mode === 'separate') {
      const k = $('gas-key').value.trim();
      if (!k) {
        setGasAddressDisplay(null);
        return;
      }
      assertIotaPrivateKey(k);
      const kp = Ed25519Keypair.fromSecretKey(k);
      setGasAddressDisplay(kp.getPublicKey().toIotaAddress());
      return;
    }
    if (mode === 'same') {
      const kp = Ed25519Keypair.deriveKeypair(mnemonicValue(), IOTA_ED25519_PATH);
      setGasAddressDisplay(kp.getPublicKey().toIotaAddress());
    }
  } catch {
    if (mode !== 'bridge') setGasAddressDisplay(null);
  }
}

const CLIPBOARD_CLEAR_MS = 60_000;

/** Copy text; in the Android app the clipboard is cleared again after a minute if unchanged. */
async function copyToClipboard(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
  if (!IS_NATIVE_APP) return;
  setTimeout(() => {
    navigator.clipboard
      .readText()
      .then((cur) => (cur === text ? navigator.clipboard.writeText('') : undefined))
      .catch(() => undefined);
  }, CLIPBOARD_CLEAR_MS);
}

function copyGasAddress() {
  const text = bridgeGasAddress ?? $('gas-address-value').textContent?.trim();
  if (!text || text === '—') {
    log(t('log.noGasAddr'));
    return;
  }
  void copyToClipboard(text).then(
    () => log(t('log.gasCopied')),
    () => log(t('log.copyFailed')),
  );
}

function vaultIdValue(): string {
  return $('vault-id').value.trim();
}

function syncVaultIdDisplays() {
  const id = vaultIdValue();
  const show = id.startsWith('0x') && id.length > 10;
  const display = show ? id : '—';
  $('vault-id-display-step4').textContent = display;
  $('vault-id-reminder-box').classList.toggle('hidden', !show);
}

function copyVaultId() {
  const text = vaultIdValue();
  if (!text.startsWith('0x') || text.length <= 10) {
    log(t('log.vaultIdCopyEmpty'));
    return;
  }
  void copyToClipboard(text).then(
    () => log(t('log.vaultIdCopied')),
    () => log(t('log.copyFailed')),
  );
}

function syncValidatorPlaceholder() {
  const sel = $('validator-select') as HTMLSelectElement;
  if (sel.options.length > 0 && sel.options[0]!.value === '') {
    sel.options[0]!.textContent = validatorsLoaded
      ? t('validators.placeholder')
      : t('validators.placeholderLoad');
  }
}

async function loadValidatorList(options: { auto?: boolean } = {}) {
  const status = $('validator-load-status');
  const btn = $('btn-load-validators');
  status.textContent = options.auto ? '' : t('validators.loading');
  btn.disabled = true;
  try {
    const list = await fetchActiveValidatorOptions(client());
    const sel = $('validator-select') as HTMLSelectElement;
    const prev = $('validator-address').value.trim() || sel.value;
    sel.replaceChildren();
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = t('validators.placeholder');
    sel.append(placeholder);
    for (const v of list) {
      const opt = document.createElement('option');
      opt.value = v.address;
      opt.textContent = v.label;
      sel.append(opt);
    }
    validatorsLoaded = true;
    syncValidatorPlaceholder();
    const match = list.find((v) => v.address.toLowerCase() === prev.toLowerCase());
    if (match) {
      sel.value = match.address;
      $('validator-address').value = match.address;
    } else if (list.length > 0 && !prev) {
      sel.value = list[0]!.address;
      $('validator-address').value = list[0]!.address;
    }
    status.textContent = t('validators.active', { n: list.length });
    if (!options.auto) log(t('validators.log', { n: list.length }));
  } catch (e) {
    status.textContent = t('common.error');
    if (!options.auto) log(`${t('btn.loadValidators')}: ${(e as Error).message}`);
  } finally {
    btn.disabled = false;
  }
}

let legacyStepHook: ((n: number) => void) | null = null;

function showStep(n: number) {
  legacyStepHook?.(n);
  document.querySelectorAll('.step-tab').forEach((btn) => {
    const step = Number(btn.getAttribute('data-step'));
    btn.classList.toggle('active', step === n);
    if (step === n) btn.setAttribute('aria-current', 'step');
    else btn.removeAttribute('aria-current');
  });
  document.querySelectorAll('.panel').forEach((p) => {
    p.classList.toggle('hidden', p.getAttribute('data-panel') !== String(n));
  });
  syncStatusBoard();
  document.querySelector<HTMLElement>(`[data-panel="${n}"] .panel-head`)?.focus({ preventScroll: true });
  void refreshGasAddressDisplay();
  if (n === 4 && !validatorsLoaded) void loadValidatorList({ auto: true });
  if (n === 3 || n === 4) syncVaultIdDisplays();
  if (n === 1 || n === 4) syncProfileUnlockUi();
  if (n === 2) void refreshNetworkStatus();
}

function parseIotaToNanos(raw: string): bigint {
  const s = raw.trim();
  if (!s) throw new Error(t('errors.amountMissing'));
  if (!/^\d+(\.\d{1,9})?$/.test(s)) throw new Error(t('errors.amountInvalid'));
  if (s.includes('.')) {
    const [whole, frac = ''] = s.split('.');
    const fracPadded = (frac + '000000000').slice(0, 9);
    return BigInt(whole || '0') * NANOS + BigInt(fracPadded);
  }
  return BigInt(s) * NANOS;
}

function vaultKeyMode(): VaultKeyMode {
  const el = document.querySelector<HTMLInputElement>('input[name="vault-key-mode"]:checked');
  return (el?.value as VaultKeyMode) ?? 'profile';
}

function syncRememberWarning() {
  $('warn-remember').classList.toggle('hidden', !$('remember-session').checked);
}

function syncGasWarnings() {
  const mode = gasMode();
  $('warn-gas-separate').classList.toggle('hidden', mode !== 'separate');
  $('gas-cli-help').classList.toggle('hidden', mode !== 'bridge');
}

function syncVaultKeyPanels() {
  const mode = vaultKeyMode();
  $('panel-key-profile').classList.toggle('hidden', mode !== 'profile');
  $('panel-key-cli').classList.toggle('hidden', mode !== 'cli');
  $('panel-key-expert').classList.toggle('hidden', mode !== 'expert');
  $('gas-mode-same-wrap').classList.toggle('hidden', mode !== 'expert');
  if (mode !== 'expert') {
    const same = document.querySelector<HTMLInputElement>('input[name="gas-mode"][value="same"]');
    if (same?.checked) {
      const fallback = IS_MOBILE ? 'separate' : 'bridge';
      document.querySelector<HTMLInputElement>(`input[name="gas-mode"][value="${fallback}"]`)?.click();
    }
  }
  for (const id of ['btn-create-vault', 'btn-withdraw', 'btn-stake', 'btn-unstake'] as const) {
    if (mode === 'cli') {
      $(id).disabled = true;
      $(id).title = t('title.cliOnly');
    } else {
      $(id).disabled = false;
      $(id).removeAttribute('title');
    }
  }
}

function mnemonicValue(): string {
  const m = $('mnemonic').value.trim().replace(/\s+/g, ' ');
  if (!m) throw new Error(t('errors.mnemonicEmpty'));
  if (!validateMnemonic(m, wordlist)) throw new Error(t('errors.mnemonicInvalid'));
  return m;
}

async function readProfileBlobFromUi(): Promise<Uint8Array | null> {
  const fileInput = $('profile-file') as HTMLInputElement;
  if (fileInput.files?.length) {
    const blob = new Uint8Array(await fileInput.files[0].arrayBuffer());
    loadedProfileBlob = blob;
    return blob;
  }
  return loadedProfileBlob;
}

function profileUnlockPassphrase(): string {
  return (
    ($('profile-pass-unlock') as HTMLInputElement | null)?.value?.trim() ||
    $('profile-pass').value.trim() ||
    ''
  );
}

async function tryUnlockProfileFromForm(): Promise<boolean> {
  if (sessionKeys) return true;
  if (vaultKeyMode() !== 'profile') return false;
  const pass = profileUnlockPassphrase();
  if (!pass) return false;
  const blob = await readProfileBlobFromUi();
  if (!blob) return false;
  try {
    sessionKeys = await decryptVaultProfileAsync(blob, pass);
    setKeyReadyHint(sessionKeys);
    persistSession();
    syncProfileUnlockUi();
    return true;
  } catch {
    return false;
  }
}

function syncProfileUnlockUi() {
  const locked =
    vaultKeyMode() === 'profile' && !sessionKeys;
  $('warn-profile-locked').classList.toggle('hidden', !locked);
  syncStatusBoard();
}

async function ensureHybridKeys() {
  const mode = vaultKeyMode();
  if (mode === 'cli') {
    throw new Error(t('errors.vaultSignCli'));
  }
  if (mode === 'profile') {
    if (!sessionKeys) {
      await tryUnlockProfileFromForm();
    }
    if (!sessionKeys) {
      syncProfileUnlockUi();
      throw new Error(t('errors.profileLockedStep'));
    }
    return sessionKeys;
  }
  return deriveHybridKeysAsync(mnemonicValue());
}

function syncStatusBoard() {
  const pillKeys = $('pill-keys');
  const mode = vaultKeyMode();
  if (mode === 'cli') {
    pillKeys.dataset.state = 'ok';
    pillKeys.textContent = 'CLI';
  } else if (mode === 'profile' && sessionKeys) {
    pillKeys.dataset.state = 'ok';
    pillKeys.textContent = t('status.ready');
  } else if (mode === 'expert') {
    const m = $('mnemonic').value.trim().replace(/\s+/g, ' ');
    if (m && validateMnemonic(m, wordlist)) {
      pillKeys.dataset.state = 'ok';
      pillKeys.textContent = t('status.ready');
    } else {
      pillKeys.dataset.state = 'off';
      pillKeys.textContent = t('status.open');
    }
  } else {
    pillKeys.dataset.state = 'warn';
    pillKeys.textContent = t('status.open');
  }

  const pillGas = $('pill-gas');
  const gm = gasMode();
  if (gm === 'bridge') {
    pillGas.dataset.state = bridgeReady ? 'ok' : 'warn';
    pillGas.textContent = bridgeReady ? 'Bridge' : t('status.load');
  } else if (gm === 'separate') {
    pillGas.dataset.state = $('gas-key').value.trim() ? 'warn' : 'off';
    pillGas.textContent = t('status.browser');
  } else {
    pillGas.dataset.state = 'ok';
    pillGas.textContent = t('status.mnemonic');
  }

  const vid = $('vault-id').value.trim();
  const pillVault = $('pill-vault');
  if (vid.startsWith('0x') && vid.length > 10) {
    pillVault.dataset.state = 'ok';
    pillVault.textContent = t('status.set');
  } else {
    pillVault.dataset.state = 'off';
    pillVault.textContent = '—';
  }
}

/** Profile carries its own gas wallet: load it into the gas field so no key has to be typed. */
function applyProfileGasWallet(keys: import('@cli/keys.js').HybridKeyMaterial) {
  const addBox = $('gas-add-box');
  if (!keys.gasSecret) {
    addBox.classList.toggle('hidden', gasMode() !== 'separate');
    return;
  }
  addBox.classList.add('hidden');
  const kp = Ed25519Keypair.fromSecretKey(keys.gasSecret);
  $('gas-key').value = kp.getSecretKey();
  document.querySelector<HTMLInputElement>('input[name="gas-mode"][value="separate"]')?.click();
  $('gas-key').dispatchEvent(new Event('input'));
  log(t('log.gasFromProfile'));
}

function setKeyReadyHint(keys: import('@cli/keys.js').HybridKeyMaterial) {
  $('key-hint').textContent = t('hint.fingerprint', { fp: keys.mnemonicFingerprint });
  applyProfileGasWallet(keys);
  syncStatusBoard();
}

async function downloadBytes(blob: Uint8Array, filename: string) {
  if (await saveFileNative(blob, filename, t('native.saveProfileTitle'))) return;
  const url = URL.createObjectURL(new Blob([blob], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function bytesToBase64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function gasMode(): 'same' | 'separate' | 'bridge' {
  const el = document.querySelector<HTMLInputElement>('input[name="gas-mode"]:checked');
  return (el?.value as 'same' | 'separate' | 'bridge') ?? 'same';
}

async function gasKeypair(): Promise<Ed25519Keypair> {
  if (gasMode() === 'bridge') {
    throw new Error(t('errors.bridgeOnly'));
  }
  if (gasMode() === 'same') {
    return Ed25519Keypair.deriveKeypair(mnemonicValue(), IOTA_ED25519_PATH);
  }
  const k = $('gas-key').value.trim();
  assertIotaPrivateKey(k);
  return Ed25519Keypair.fromSecretKey(k);
}

function rpcUrl(): string {
  const u = $('rpc-url').value.trim();
  assertSafeRpcUrl(u);
  return u;
}

function client(): IotaClient {
  return new IotaClient({ url: rpcUrl() });
}

async function runTx(tx: Transaction): Promise<string> {
  const c = client();
  const { digest } = await signAndExecute(c, tx, rpcUrl(), gasMode(), gasKeypair, bridgeReady);
  return digest;
}

function vaultEraSlug(): string {
  return ($('vault-era') as HTMLSelectElement).value;
}

function syncVaultEraHint() {
  const slug = vaultEraSlug();
  const hint = $('vault-era-hint');
  if (slug === 'auto') {
    hint.textContent = t('vaultEra.autoHint');
    return;
  }
  const rel = findReleaseBySlug(slug);
  if (!rel) return;
  hint.textContent = rel.drainOnly ? t('vaultEra.drainHint') : t('vaultEra.createHint');
}

function populateVaultEraSelect(preserveValue = true) {
  const sel = $('vault-era') as HTMLSelectElement;
  const prev = preserveValue ? sel.value : 'auto';
  sel.replaceChildren();
  const auto = document.createElement('option');
  auto.value = 'auto';
  auto.textContent = t('vaultEra.auto');
  sel.appendChild(auto);
  for (const rel of releasesForNetwork(VAULT_NETWORK)) {
    const opt = document.createElement('option');
    opt.value = rel.slug;
    opt.textContent = formatReleaseOptionLabel(rel, getLocale());
    sel.appendChild(opt);
  }
  if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
  else sel.value = LATEST_RELEASE.slug;
  syncVaultEraHint();
}

function applyVaultEraSelection(logChange = false) {
  const slug = vaultEraSlug();
  syncVaultEraHint();
  if (slug === 'auto') return;
  const rel = findReleaseBySlug(slug);
  if (!rel) return;
  $('package-id').value = rel.packageId;
  if (logChange) log(t('vaultEra.applied', { when: rel.publishedOn }));
  persistSession();
}

function syncVaultEraFromPackage(packageId: string) {
  const rel = findReleaseByPackageId(packageId);
  const sel = $('vault-era') as HTMLSelectElement;
  if (rel) sel.value = rel.slug;
  else sel.value = 'auto';
  syncVaultEraHint();
}

async function vaultOpContext(vaultId: string) {
  return resolveVaultOperation(client(), vaultId, releaseHintFromEraSlug(vaultEraSlug()));
}

function fieldBytes(v: unknown): Uint8Array | null {
  if (Array.isArray(v)) return Uint8Array.from(v as number[]);
  if (typeof v === 'string') {
    try {
      return base64ToBytes(v);
    } catch {
      return null;
    }
  }
  return null;
}

/** Fail early with a clear message when the unlocked profile is not the one that owns the vault. */
function assertKeysMatchVault(
  ctx: { version: number; fields: Record<string, unknown> },
  keys: import('@cli/keys.js').HybridKeyMaterial,
) {
  const onChain = fieldBytes(ctx.fields.ed25519_pk);
  if (!onChain) return;
  const mine = keys.ed25519.publicKey;
  if (onChain.length !== mine.length || onChain.some((b, i) => b !== mine[i])) {
    throw new Error(t('errors.keysMismatch'));
  }
}

/** Translate the most common Move abort codes of the vault into plain language. */
function explainTxError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  const m = /MoveAbort\([\s\S]*?\},\s*(\d+)\)/.exec(msg) ?? /abort ?code:?\s*(\d+)/i.exec(msg);
  const code = m ? Number(m[1]) : NaN;
  const known: Record<number, string> = { 4: 'errors.abort4', 5: 'errors.abort5', 8: 'errors.abort8', 9: 'errors.abort9', 10: 'errors.abort10' };
  return known[code] ? `${t(known[code]!)} (${msg})` : msg;
}

async function vaultNonce(vaultId: string): Promise<bigint> {
  const vaultObj = await client().getObject({ id: vaultId, options: { showContent: true } });
  return BigInt(
    (vaultObj.data?.content as { fields?: { nonce?: string } })?.fields?.nonce ?? '0',
  );
}

function persistSession() {
  if (!$('remember-session').checked) {
    sessionStorage.removeItem(STORAGE_KEY);
    return;
  }
  const payload: Record<string, string> = {
    vaultKeyMode: vaultKeyMode(),
    rpc: $('rpc-url').value,
    packageId: $('package-id').value,
    vaultId: $('vault-id').value,
    systemState: $('system-state-id').value,
    vaultEra: vaultEraSlug(),
  };
  if (vaultKeyMode() === 'expert' && !IS_NATIVE_APP) {
    payload.mnemonic = $('mnemonic').value.trim();
  }
  if (vaultKeyMode() === 'profile' && loadedProfileBlob) {
    payload.profileBlob = bytesToBase64(loadedProfileBlob);
  }
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function restoreSession() {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return;
  try {
    const d = JSON.parse(raw) as Record<string, string>;
    if (d.vaultKeyMode) {
      const radio = document.querySelector<HTMLInputElement>(
        `input[name="vault-key-mode"][value="${d.vaultKeyMode}"]`,
      );
      radio?.click();
    }
    if (d.mnemonic) $('mnemonic').value = d.mnemonic;
    if (d.profileBlob) loadedProfileBlob = base64ToBytes(d.profileBlob);
    if (d.rpc) $('rpc-url').value = d.rpc;
    if (d.packageId) $('package-id').value = d.packageId;
    if (d.vaultEra) {
      ($('vault-era') as HTMLSelectElement).value = d.vaultEra;
      syncVaultEraHint();
    }
    if (d.vaultId) {
      $('vault-id').value = d.vaultId;
      syncVaultIdDisplays();
    }
    if (d.systemState) $('system-state-id').value = d.systemState;
    $('remember-session').checked = true;
    syncVaultKeyPanels();
    if (d.profileBlob && d.vaultKeyMode === 'profile') {
      $('key-hint').textContent = t('hint.profileSession');
    }
    syncProfileUnlockUi();
  } catch {
    /* ignore */
  }
}

/** Hide CLI-only options on phones and pay gas from a separate key instead (see below). */
function applyMobileDefaults() {
  if (!IS_MOBILE) return;
  document.documentElement.classList.add('is-mobile');
  for (const sel of ['input[name="gas-mode"][value="bridge"]', 'input[name="vault-key-mode"][value="cli"]']) {
    const input = document.querySelector<HTMLInputElement>(sel);
    if (!input) continue;
    input.disabled = true;
    input.closest('label')?.classList.add('hidden');
  }
  if (gasMode() === 'bridge') {
    document.querySelector<HTMLInputElement>('input[name="gas-mode"][value="separate"]')?.click();
  }
  if (vaultKeyMode() === 'cli') {
    document.querySelector<HTMLInputElement>('input[name="vault-key-mode"][value="profile"]')?.click();
  }
}

async function refreshNetworkStatus() {
  const el = $('network-status');
  try {
    const st = await fetchNetworkStatus(client());
    const key = st.protocol42Ready ? 'net.status.ok' : 'net.status.warn';
    el.textContent = t(key, {
      proto: String(st.protocolVersion),
      max: String(st.maxSupportedProtocolVersion),
      chain: st.chainShort,
    });
    el.dataset.state = st.protocol42Ready ? 'ok' : 'warn';
  } catch (e) {
    el.textContent = t('net.status.error', { msg: (e as Error).message });
    el.dataset.state = 'error';
  }
}

async function refreshVault() {
  if (!$('vault-id').value.trim().startsWith('0x')) return;
  const vaultId = assertObjectId($('vault-id').value.trim(), t('label.vaultId'));
  const obj = await client().getObject({ id: vaultId, options: { showContent: true, showType: true } });
  const objectType = obj.data?.type ?? (obj.data?.content as { type?: string } | undefined)?.type;
  if (objectType) {
    const pkg = packageIdFromVaultType(objectType);
    $('package-id').value = pkg;
    syncVaultEraFromPackage(pkg);
  }
  const f = (obj.data?.content as {
    fields?: Record<string, unknown> & {
      balance?: string;
      nonce?: string;
      staked_positions?: { fields?: { size?: string } };
    };
  })?.fields;
  if (f && !vaultHasChainIdField(f)) {
    log(t('log.vaultV1LegacyMode'));
  }
  const bal = BigInt((f?.balance as string) ?? '0');
  $('vault-balance').textContent = (Number(bal) / 1e9).toFixed(4);
  $('vault-nonce').textContent = (f?.nonce as string) ?? '—';
  $('staked-count').textContent = f?.staked_positions?.fields?.size ?? '0';
}

document.querySelectorAll('.step-tab').forEach((btn) => {
  btn.addEventListener('click', () => showStep(Number(btn.getAttribute('data-step'))));
});

document.querySelectorAll('.btn-next-step, .btn-prev-step').forEach((btn) => {
  btn.addEventListener('click', () => showStep(Number(btn.getAttribute('data-go'))));
});

document.querySelectorAll('input[name="vault-key-mode"]').forEach((r) => {
  r.addEventListener('change', () => {
    sessionKeys = null;
    $('key-hint').textContent = '';
    syncVaultKeyPanels();
    syncProfileUnlockUi();
    persistSession();
    if (vaultKeyMode() === 'expert') {
      log(t('log.expertWarn'));
    }
  });
});

$('btn-create-profile').addEventListener('click', async () => {
  const btn = $('btn-create-profile') as HTMLButtonElement;
  btn.disabled = true;
  try {
    const p1 = $('profile-pass').value;
    const p2 = $('profile-pass2').value;
    if (p1 !== p2) throw new Error(t('errors.passMismatch'));
    const { blob, keys } = await createEncryptedVaultProfileAsync(p1);
    loadedProfileBlob = blob;
    sessionKeys = keys;
    await downloadBytes(blob, `vault-${keys.mnemonicFingerprint}.pqvault`);
    setKeyReadyHint(keys);
    $('profile-pass').value = '';
    $('profile-pass2').value = '';
    persistSession();
    syncProfileUnlockUi();
    log(t('log.profileCreated'));
  } catch (e) {
    log(`${t('log.profilePrefix')} ${(e as Error).message}`);
  } finally {
    btn.disabled = false;
  }
});

$('btn-unlock-profile').addEventListener('click', async () => {
  try {
    const pass =
      ($('profile-pass-unlock') as HTMLInputElement | null)?.value?.trim() ||
      $('profile-pass').value.trim();
    if (!pass) throw new Error(t('errors.passRequired'));
    let blob = loadedProfileBlob;
    const fileInput = $('profile-file') as HTMLInputElement;
    if (fileInput.files?.length) {
      blob = new Uint8Array(await fileInput.files[0].arrayBuffer());
      loadedProfileBlob = blob;
    }
    if (!blob) throw new Error(t('errors.noProfileFile'));
    sessionKeys = await decryptVaultProfileAsync(blob, pass);
    setKeyReadyHint(sessionKeys);
    $('profile-pass-unlock').value = '';
    persistSession();
    log(t('log.unlocked'));
    syncProfileUnlockUi();
  } catch (e) {
    log(`${t('log.unlockPrefix')} ${(e as Error).message}`);
    syncProfileUnlockUi();
  }
});

$('profile-file').addEventListener('change', () => {
  sessionKeys = null;
  $('key-hint').textContent = '';
  syncProfileUnlockUi();
  persistSession();
});

$('btn-gen-mnemonic').addEventListener('click', async () => {
  $('mnemonic').value = generateMnemonic(wordlist, 256);
  const h = await deriveHybridKeysAsync($('mnemonic').value);
  setKeyReadyHint(h);
  persistSession();
  log(t('log.mnemonicNew'));
});

document.querySelectorAll('input[name="gas-mode"]').forEach((r) => {
  r.addEventListener('change', () => {
    const mode = gasMode();
    $('gas-key-wrap').classList.toggle('hidden', mode !== 'separate');
    $('btn-load-gas-bridge').classList.toggle('hidden', mode !== 'bridge');
    if (mode !== 'bridge') {
      bridgeReady = false;
      bridgeGasAddress = null;
    }
    if (sessionKeys) applyProfileGasWallet(sessionKeys);
    syncGasWarnings();
    syncStatusBoard();
    void refreshGasAddressDisplay();
  });
});

$('btn-copy-gas-address').addEventListener('click', copyGasAddress);
$('btn-copy-gas-address-step4').addEventListener('click', copyGasAddress);
$('btn-copy-vault-id').addEventListener('click', copyVaultId);
$('btn-copy-vault-id-step4').addEventListener('click', copyVaultId);

$('btn-refresh-gas-balance').addEventListener('click', () => void refreshGasWalletBalance());
$('btn-refresh-gas-balance-step4').addEventListener('click', () => void refreshGasWalletBalance());

$('btn-load-validators').addEventListener('click', () => void loadValidatorList());
$('validator-select').addEventListener('change', () => {
  const v = ($('validator-select') as HTMLSelectElement).value;
  if (v) $('validator-address').value = v;
});

$('gas-key').addEventListener('input', () => {
  syncStatusBoard();
  void refreshGasAddressDisplay();
});
$('vault-id').addEventListener('input', () => {
  syncStatusBoard();
  syncVaultIdDisplays();
  persistSession();
});
$('mnemonic').addEventListener('input', () => {
  syncStatusBoard();
  void refreshGasAddressDisplay();
});

$('remember-session').addEventListener('change', () => {
  syncRememberWarning();
  persistSession();
});

$('btn-load-gas-bridge').addEventListener('click', async () => {
  $('gas-status').textContent = t('log.connecting');
  try {
    const res = await fetch(`${BRIDGE}/api/gas-address`, { credentials: 'omit' });
    if (!res.ok) throw new Error(`Bridge ${res.status}`);
    const json = (await res.json()) as { address: string };
    bridgeReady = true;
    bridgeGasAddress = json.address;
    setGasAddressDisplay(json.address);
    $('gas-status').textContent = t('log.bridgeActive', { addr: json.address });
    log(t('log.bridgeConnected', { addr: json.address }));
    syncStatusBoard();
  } catch (e) {
    bridgeReady = false;
    bridgeGasAddress = null;
    if (gasMode() === 'bridge') setGasAddressDisplay(null);
    $('gas-status').textContent = t('log.bridgeOffline');
    log(`${t('log.bridgeError')} ${(e as Error).message}`);
    syncStatusBoard();
  }
});

$('btn-create-vault').addEventListener('click', async () => {
  const existing = $('vault-id').value.trim();
  if (existing.startsWith('0x') && existing.length > 10) {
    const ok = window.confirm(t('confirm.newVault'));
    if (!ok) return;
  }
  const btn = $('btn-create-vault');
  btn.disabled = true;
  try {
    const hybrid = await ensureHybridKeys();
    const packageId = assertPackageId($('package-id').value.trim());
    const rel = findReleaseByPackageId(packageId);
    if (rel?.drainOnly) throw new Error(t('vaultEra.noCreateDrain'));
    if (rel && rel.layoutVersion < 2) throw new Error(t('vaultEra.createUseLatest'));
    const chainId = await fetchChainIdBytes(client());
    const tx = new Transaction();
    tx.moveCall({
      target: `${packageId}::${MODULE}::create_vault`,
      typeArguments: [IOTA_TYPE],
      arguments: [
        tx.pure.vector('u8', [...hybrid.ed25519.publicKey]),
        tx.pure.vector('u8', [...hybrid.slhDsaSha2128s.publicKey]),
        tx.pure.u8(1),
        tx.pure.vector('u8', [...chainId]),
      ],
    });
    const digest = await runTx(tx);
    const tb = await client().getTransactionBlock({
      digest,
      options: { showObjectChanges: true },
    });
    const created = tb.objectChanges?.find(
      (c) => c.type === 'created' && 'objectType' in c && String(c.objectType).includes('PQVault'),
    );
    if (created && 'objectId' in created) {
      $('vault-id').value = created.objectId;
      persistSession();
    }
    log(t('log.vaultCreated', { digest }));
    log(t('log.vaultIdSave'));
    syncVaultIdDisplays();
    await refreshVault();
    showStep(4);
  } catch (e) {
    log(`${t('log.errorPrefix')} ${(e as Error).message}`);
  } finally {
    btn.disabled = false;
  }
});

$('btn-deposit').addEventListener('click', async () => {
  const btn = $('btn-deposit');
  btn.disabled = true;
  try {
    const amountNanos = parseIotaToNanos($('deposit-amount').value);
    const vaultId = assertObjectId($('vault-id').value.trim(), t('label.vaultId'));
    const packageId = assertPackageId($('package-id').value.trim());
    const tx = new Transaction();
    const [coin] = tx.splitCoins(tx.gas, [tx.pure.u64(amountNanos)]);
    tx.moveCall({
      target: `${packageId}::${MODULE}::deposit`,
      typeArguments: [IOTA_TYPE],
      arguments: [tx.object(vaultId), coin],
    });
    const digest = await runTx(tx);
    log(t('log.depositOk', { digest }));
    await refreshVault();
    await refreshGasWalletBalance();
  } catch (e) {
    log(`${t('log.depositFail')} ${(e as Error).message}`);
  } finally {
    btn.disabled = false;
  }
});

$('btn-withdraw').addEventListener('click', async () => {
  const btn = $('btn-withdraw');
  btn.disabled = true;
  try {
    const keys = await ensureHybridKeys();
    const vaultId = assertObjectId($('vault-id').value.trim(), t('label.vaultId'));
    const uiPackageId = assertPackageId($('package-id').value.trim());
    const recipient = assertIotaAddress($('withdraw-recipient').value, t('label.recipient'));
    const amountNanos = parseIotaToNanos($('withdraw-amount').value);
    const ctx = await vaultOpContext(vaultId);
    assertPackageMatchesVault(ctx, uiPackageId);
    assertKeysMatchVault(ctx, keys);
    const nonce = await vaultNonce(vaultId);
    const sigs = await dualSignAsync(
      buildWithdrawPayload(ctx, vaultId, recipient, amountNanos, nonce),
      keys,
    );

    const tx = new Transaction();
    tx.moveCall({
      target: `${ctx.packageId}::${MODULE}::withdraw`,
      typeArguments: [IOTA_TYPE],
      arguments: [
        tx.object(vaultId),
        tx.pure.address(recipient),
        tx.pure.u64(amountNanos),
        tx.pure.vector('u8', [...sigs.ed25519Signature]),
        tx.pure.vector('u8', [...sigs.slhDsaSignature]),
      ],
    });
    log(t('log.withdrawSending'));
    const digest = await runTx(tx);
    log(t('log.withdrawOk', { digest }));
    await refreshVault();
  } catch (e) {
    log(`${t('log.withdrawFail')} ${explainTxError(e)}`);
  } finally {
    btn.disabled = false;
  }
});

$('btn-stake').addEventListener('click', async () => {
  const btn = $('btn-stake');
  btn.disabled = true;
  try {
    const keys = await ensureHybridKeys();
    const vaultId = assertObjectId($('vault-id').value.trim(), t('label.vaultId'));
    const uiPackageId = assertPackageId($('package-id').value.trim());
    const validator = assertIotaAddress($('validator-address').value, t('label.validator'));
    const systemState = assertObjectId($('system-state-id').value.trim(), t('label.systemState'));
    const amountNanos = parseIotaToNanos($('stake-amount').value);
    const ctx = await vaultOpContext(vaultId);
    assertPackageMatchesVault(ctx, uiPackageId);
    assertKeysMatchVault(ctx, keys);
    const nonce = await vaultNonce(vaultId);
    const sigs = await dualSignAsync(buildStakePayload(ctx, vaultId, validator, amountNanos, nonce), keys);

    const tx = new Transaction();
    tx.moveCall({
      target: `${ctx.packageId}::${MODULE}::stake_from_vault`,
      arguments: [
        tx.object(vaultId),
        tx.object(systemState),
        tx.pure.address(validator),
        tx.pure.u64(amountNanos),
        tx.pure.vector('u8', [...sigs.ed25519Signature]),
        tx.pure.vector('u8', [...sigs.slhDsaSignature]),
      ],
    });
    log(t('log.stakeSending'));
    const digest = await runTx(tx);
    log(t('log.stakeOk', { digest }));
    await refreshVault();
  } catch (e) {
    log(`${t('log.stakeFail')} ${explainTxError(e)}`);
  } finally {
    btn.disabled = false;
  }
});

$('btn-unstake').addEventListener('click', async () => {
  const btn = $('btn-unstake');
  btn.disabled = true;
  try {
    const keys = await ensureHybridKeys();
    const vaultId = assertObjectId($('vault-id').value.trim(), t('label.vaultId'));
    const uiPackageId = assertPackageId($('package-id').value.trim());
    const stakedId = assertObjectId($('staked-iota-id').value.trim(), t('label.stakedIota'));
    const systemState = assertObjectId($('system-state-id').value.trim(), t('label.systemState'));
    const ctx = await vaultOpContext(vaultId);
    assertPackageMatchesVault(ctx, uiPackageId);
    assertKeysMatchVault(ctx, keys);
    const nonce = await vaultNonce(vaultId);
    const sigs = await dualSignAsync(buildUnstakePayload(ctx, vaultId, stakedId, nonce), keys);

    const tx = new Transaction();
    tx.moveCall({
      target: `${ctx.packageId}::${MODULE}::unstake_to_vault`,
      arguments: [
        tx.object(vaultId),
        tx.object(systemState),
        tx.pure.id(stakedId),
        tx.pure.vector('u8', [...sigs.ed25519Signature]),
        tx.pure.vector('u8', [...sigs.slhDsaSignature]),
      ],
    });
    log(t('log.unstakeSending'));
    const digest = await runTx(tx);
    log(t('log.unstakeOk', { digest }));
    await refreshVault();
  } catch (e) {
    log(`${t('log.unstakeFail')} ${explainTxError(e)}`);
  } finally {
    btn.disabled = false;
  }
});

$('btn-add-gas').addEventListener('click', async () => {
  try {
    const pass = $('gas-add-pass').value.trim();
    if (!pass) throw new Error(t('errors.passRequired'));
    if (!loadedProfileBlob) throw new Error(t('errors.noProfileFile'));
    const { blob, keys } = await addGasWalletAsync(loadedProfileBlob, pass);
    loadedProfileBlob = blob;
    sessionKeys = keys;
    $('gas-add-pass').value = '';
    await downloadBytes(blob, `vault-${keys.mnemonicFingerprint}.pqvault`);
    setKeyReadyHint(keys);
    persistSession();
    log(t('log.gasAdded'));
  } catch (e) {
    log(`${t('log.profilePrefix')} ${(e as Error).message}`);
  }
});

$('btn-refresh').addEventListener('click', () => {
  refreshVault().catch((e) => log(String(e)));
  void refreshGasWalletBalance();
});

function clearSession(logKey: 'log.sessionCleared' = 'log.sessionCleared') {
  sessionStorage.removeItem(STORAGE_KEY);
  sessionKeys = null;
  loadedProfileBlob = null;
  $('mnemonic').value = '';
  $('profile-pass').value = '';
  $('profile-pass2').value = '';
  $('profile-pass-unlock').value = '';
  ($('profile-file') as HTMLInputElement).value = '';
  $('gas-key').value = '';
  $('remember-session').checked = false;
  bridgeReady = false;
  bridgeGasAddress = null;
  setGasAddressDisplay(null);
  $('key-hint').textContent = '';
  syncStatusBoard();
  syncProfileUnlockUi();
  log(t(logKey));
}

$('btn-clear-session').addEventListener('click', () => clearSession());

// Android app: wipe keys from memory when the app is backgrounded for a while or sits idle.
if (IS_NATIVE_APP) {
  const BACKGROUND_LOCK_MS = 60_000;
  const IDLE_LOCK_MS = 5 * 60_000;
  let bgTimer: ReturnType<typeof setTimeout> | undefined;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  const lock = () => {
    if (sessionKeys || loadedProfileBlob || $('mnemonic').value || $('gas-key').value) clearSession();
  };
  const resetIdle = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(lock, IDLE_LOCK_MS);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      bgTimer = setTimeout(lock, BACKGROUND_LOCK_MS);
    } else {
      clearTimeout(bgTimer);
      resetIdle();
    }
  });
  for (const ev of ['pointerdown', 'keydown', 'scroll'] as const) {
    document.addEventListener(ev, resetIdle, { passive: true });
  }
  resetIdle();
}

onLocaleChange(() => {
  populateVaultEraSelect(true);
  syncStatusBoard();
  syncValidatorPlaceholder();
  syncProfileUnlockUi();
  void refreshNetworkStatus();
});

$('vault-era').addEventListener('change', () => applyVaultEraSelection(true));

$('rpc-url').addEventListener('change', () => {
  void refreshNetworkStatus();
});

initSmartAccountPanel({
  $,
  rpcUrl,
  client,
  log,
  gasPublicKeyHex: async () => {
    if (gasMode() === 'bridge') {
      log(t('sa.bridgeNoPk'));
      return null;
    }
    return publicKeyHexFromEd25519Keypair(gasKeypair);
  },
});

populateVaultEraSelect(false);
($('vault-era') as HTMLSelectElement).value = LATEST_RELEASE.slug;
$('package-id').value = DEFAULT_PACKAGE;
if (DEFAULT_VAULT) $('vault-id').value = DEFAULT_VAULT;
$('system-state-id').value = DEFAULT_SYSTEM_STATE;
restoreSession();
applyMobileDefaults();
syncVaultEraHint();
syncVaultKeyPanels();
$('gas-key-wrap').classList.toggle('hidden', gasMode() !== 'separate');
$('btn-load-gas-bridge').classList.toggle('hidden', gasMode() !== 'bridge');
syncRememberWarning();
syncGasWarnings();
syncStatusBoard();
syncValidatorPlaceholder();
syncVaultIdDisplays();
syncProfileUnlockUi();
log(t('log.ready'));

// Phone / Android app: one short page at a time with a visible "step x of y" progress.
if (IS_MOBILE || window.matchMedia('(max-width: 640px)').matches) {
  document.querySelector<HTMLInputElement>('input[name="gas-mode"][value="separate"]')?.click();
  initWizard({
    showStep,
    setLegacyHook: (fn) => {
      legacyStepHook = fn;
    },
  });
  applyI18n();
}
