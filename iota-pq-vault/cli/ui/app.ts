import { IotaClient } from '@iota/iota-sdk/client';
import { Ed25519Keypair } from '@iota/iota-sdk/keypairs/ed25519';
import { Transaction } from '@iota/iota-sdk/transactions';
import { generateMnemonic, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import { deriveHybridKeysFromMnemonic, dualSign, IOTA_ED25519_PATH } from '@cli/keys.js';
import { createEncryptedVaultProfile, decryptVaultProfile } from '@cli/vault-keystore.js';
import { stakePayload, unstakePayload, withdrawPayload } from '@cli/payloads.js';
import { signAndExecute } from './execute.js';
import { fetchActiveValidatorOptions } from './validators.js';
import {
  assertIotaAddress,
  assertIotaPrivateKey,
  assertObjectId,
  assertPackageId,
  assertSafeRpcUrl,
  sanitizeLogLine,
} from './security.js';

const MODULE = 'pq_vault';
const IOTA_TYPE = '0x2::iota::IOTA';
const NANOS = 1_000_000_000n;
const DEFAULT_PACKAGE =
  '0x754fdf30eb96541af04943c4d4d5a90a4d6598b4d9a8de029e49c1b46a65bc06';
const DEFAULT_SYSTEM_STATE =
  '0x0000000000000000000000000000000000000000000000000000000000000005';
const BRIDGE = 'http://127.0.0.1:39281';
const STORAGE_KEY = 'iota_pq_vault_ui_v1';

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
    const owner = assertIotaAddress(raw, 'Gas-Adresse');
    const bal = await client().getBalance({ owner });
    const total = BigInt(bal.totalBalance);
    const iota = formatGasIota(total);
    setGasBalanceDisplay(`${iota} IOTA`, total > 0n ? 'ok' : 'warn');
  } catch (e) {
    setGasBalanceDisplay('Fehler', 'warn');
    log(`Gas-Saldo: ${(e as Error).message}`);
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

function copyGasAddress() {
  const text = bridgeGasAddress ?? $('gas-address-value').textContent?.trim();
  if (!text || text === '—') {
    log('Keine Gas-Adresse — zuerst in Schritt 2 laden.');
    return;
  }
  void navigator.clipboard.writeText(text).then(
    () => log('Gas-Adresse in Zwischenablage kopiert.'),
    () => log('Kopieren fehlgeschlagen — Adresse manuell markieren.'),
  );
}

async function loadValidatorList(options: { auto?: boolean } = {}) {
  const status = $('validator-load-status');
  const btn = $('btn-load-validators');
  status.textContent = options.auto ? '' : 'Lade …';
  btn.disabled = true;
  try {
    const list = await fetchActiveValidatorOptions(client());
    const sel = $('validator-select') as HTMLSelectElement;
    const prev = $('validator-address').value.trim() || sel.value;
    sel.replaceChildren();
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '— Validator wählen —';
    sel.append(placeholder);
    for (const v of list) {
      const opt = document.createElement('option');
      opt.value = v.address;
      opt.textContent = v.label;
      sel.append(opt);
    }
    validatorsLoaded = true;
    const match = list.find((v) => v.address.toLowerCase() === prev.toLowerCase());
    if (match) {
      sel.value = match.address;
      $('validator-address').value = match.address;
    } else if (list.length > 0 && !prev) {
      sel.value = list[0]!.address;
      $('validator-address').value = list[0]!.address;
    }
    status.textContent = `${list.length} aktiv`;
    if (!options.auto) log(`Validatoren: ${list.length} aktiv (Testnet).`);
  } catch (e) {
    status.textContent = 'Fehler';
    if (!options.auto) log(`Validatoren: ${(e as Error).message}`);
  } finally {
    btn.disabled = false;
  }
}

function showStep(n: number) {
  document.querySelectorAll('.step-tab').forEach((btn) => {
    const step = Number(btn.getAttribute('data-step'));
    btn.classList.toggle('active', step === n);
    btn.classList.toggle('step-tab--done', step < n);
  });
  document.querySelectorAll('.panel').forEach((p) => {
    p.classList.toggle('hidden', p.getAttribute('data-panel') !== String(n));
  });
  syncStatusBoard();
  void refreshGasAddressDisplay();
  if (n === 4 && !validatorsLoaded) void loadValidatorList({ auto: true });
}

function parseIotaToNanos(raw: string): bigint {
  const t = raw.trim();
  if (!t) throw new Error('Betrag fehlt');
  if (!/^\d+(\.\d{1,9})?$/.test(t)) throw new Error('Ungültiger Betrag');
  if (t.includes('.')) {
    const [whole, frac = ''] = t.split('.');
    const fracPadded = (frac + '000000000').slice(0, 9);
    return BigInt(whole || '0') * NANOS + BigInt(fracPadded);
  }
  return BigInt(t) * NANOS;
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
      const bridge = document.querySelector<HTMLInputElement>('input[name="gas-mode"][value="bridge"]');
      bridge?.click();
    }
  }
  for (const id of ['btn-create-vault', 'btn-withdraw', 'btn-stake', 'btn-unstake'] as const) {
    if (mode === 'cli') {
      $(id).disabled = true;
      $(id).title = 'Nur mit Profil oder Expertenmodus — sonst CLI nutzen';
    } else {
      $(id).disabled = false;
      $(id).removeAttribute('title');
    }
  }
}

function mnemonicValue(): string {
  const m = $('mnemonic').value.trim().replace(/\s+/g, ' ');
  if (!m) throw new Error('Bitte Mnemonic eingeben oder neu erzeugen.');
  if (!validateMnemonic(m, wordlist)) throw new Error('Ungültige Mnemonic.');
  return m;
}

function hybridKeys() {
  const mode = vaultKeyMode();
  if (mode === 'cli') {
    throw new Error('Vault-Signatur nur in der CLI — Schritt 1: Profil oder Expertenmodus wählen.');
  }
  if (mode === 'profile') {
    if (!sessionKeys) {
      throw new Error('Profil noch nicht entsperrt — Datei laden und „Profil entsperren“.');
    }
    return sessionKeys;
  }
  return deriveHybridKeysFromMnemonic(mnemonicValue());
}

function syncStatusBoard() {
  const pillKeys = $('pill-keys');
  const mode = vaultKeyMode();
  if (mode === 'cli') {
    pillKeys.dataset.state = 'ok';
    pillKeys.textContent = 'CLI';
  } else if (mode === 'profile' && sessionKeys) {
    pillKeys.dataset.state = 'ok';
    pillKeys.textContent = 'Bereit';
  } else if (mode === 'expert') {
    const m = $('mnemonic').value.trim().replace(/\s+/g, ' ');
    if (m && validateMnemonic(m, wordlist)) {
      pillKeys.dataset.state = 'ok';
      pillKeys.textContent = 'Bereit';
    } else {
      pillKeys.dataset.state = 'off';
      pillKeys.textContent = 'Offen';
    }
  } else {
    pillKeys.dataset.state = 'warn';
    pillKeys.textContent = 'Offen';
  }

  const pillGas = $('pill-gas');
  const gm = gasMode();
  if (gm === 'bridge') {
    pillGas.dataset.state = bridgeReady ? 'ok' : 'warn';
    pillGas.textContent = bridgeReady ? 'Bridge' : 'Laden';
  } else if (gm === 'separate') {
    pillGas.dataset.state = $('gas-key').value.trim() ? 'warn' : 'off';
    pillGas.textContent = 'Browser';
  } else {
    pillGas.dataset.state = 'ok';
    pillGas.textContent = 'Mnemonic';
  }

  const vid = $('vault-id').value.trim();
  const pillVault = $('pill-vault');
  if (vid.startsWith('0x') && vid.length > 10) {
    pillVault.dataset.state = 'ok';
    pillVault.textContent = 'Gesetzt';
  } else {
    pillVault.dataset.state = 'off';
    pillVault.textContent = '—';
  }
}

function setKeyReadyHint(keys: import('@cli/keys.js').HybridKeyMaterial) {
  $('key-hint').textContent = `Fingerprint ${keys.mnemonicFingerprint} — Hybrid-Schlüssel bereit.`;
  syncStatusBoard();
}

function downloadBytes(blob: Uint8Array, filename: string) {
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
    throw new Error('Im Bridge-Modus signiert nur der lokale CLI-Dienst');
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
  };
  if (vaultKeyMode() === 'expert') {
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
    if (d.vaultId) $('vault-id').value = d.vaultId;
    if (d.systemState) $('system-state-id').value = d.systemState;
    $('remember-session').checked = true;
    syncVaultKeyPanels();
    if (d.profileBlob && d.vaultKeyMode === 'profile') {
      $('key-hint').textContent =
        'Profil-Datei aus Sitzung — bitte Passphrase eingeben und „Profil entsperren“.';
    }
  } catch {
    /* ignore */
  }
}

async function refreshVault() {
  if (!$('vault-id').value.trim().startsWith('0x')) return;
  const vaultId = assertObjectId($('vault-id').value.trim(), 'Vault-ID');
  const obj = await client().getObject({ id: vaultId, options: { showContent: true } });
  const f = (obj.data?.content as {
    fields?: {
      balance?: string;
      nonce?: string;
      staked_positions?: { fields?: { size?: string } };
    };
  })?.fields;
  const bal = BigInt(f?.balance ?? '0');
  $('vault-balance').textContent = (Number(bal) / 1e9).toFixed(4);
  $('vault-nonce').textContent = f?.nonce ?? '—';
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
    syncVaultKeyPanels();
    syncStatusBoard();
    persistSession();
    if (vaultKeyMode() === 'expert') {
      log('Warnung: Expertenmodus — Mnemonic exponiert alle Vault-Rechte.');
    }
  });
});

$('btn-create-profile').addEventListener('click', () => {
  try {
    const p1 = $('profile-pass').value;
    const p2 = $('profile-pass2').value;
    if (p1 !== p2) throw new Error('Passphrasen stimmen nicht überein.');
    const { blob, keys } = createEncryptedVaultProfile(p1);
    loadedProfileBlob = blob;
    sessionKeys = keys;
    downloadBytes(blob, `vault-${keys.mnemonicFingerprint}.pqvault`);
    setKeyReadyHint(keys);
    $('profile-pass').value = '';
    $('profile-pass2').value = '';
    persistSession();
    log('Profil erzeugt und heruntergeladen — .pqvault offline sichern.');
  } catch (e) {
    log(`Profil: ${(e as Error).message}`);
  }
});

$('btn-unlock-profile').addEventListener('click', async () => {
  try {
    const pass =
      ($('profile-pass-unlock') as HTMLInputElement | null)?.value?.trim() ||
      $('profile-pass').value.trim();
    if (!pass) throw new Error('Passphrase eingeben.');
    let blob = loadedProfileBlob;
    const fileInput = $('profile-file') as HTMLInputElement;
    if (fileInput.files?.length) {
      blob = new Uint8Array(await fileInput.files[0].arrayBuffer());
      loadedProfileBlob = blob;
    }
    if (!blob) throw new Error('Keine Profil-Datei — erst anlegen oder Datei wählen.');
    sessionKeys = decryptVaultProfile(blob, pass);
    setKeyReadyHint(sessionKeys);
    $('profile-pass-unlock').value = '';
    persistSession();
    log('Profil entsperrt — Schlüssel nur im Tab-Speicher.');
  } catch (e) {
    log(`Entsperren: ${(e as Error).message}`);
  }
});

$('btn-gen-mnemonic').addEventListener('click', () => {
  $('mnemonic').value = generateMnemonic(wordlist, 256);
  const h = deriveHybridKeysFromMnemonic($('mnemonic').value);
  setKeyReadyHint(h);
  persistSession();
  log('Neue Mnemonic (Expertenmodus). Bitte offline sichern.');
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
    syncGasWarnings();
    syncStatusBoard();
    void refreshGasAddressDisplay();
  });
});

$('btn-copy-gas-address').addEventListener('click', copyGasAddress);
$('btn-copy-gas-address-step4').addEventListener('click', copyGasAddress);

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
  $('gas-status').textContent = 'Verbinde …';
  try {
    const res = await fetch(`${BRIDGE}/api/gas-address`, { credentials: 'omit' });
    if (!res.ok) throw new Error(`Bridge ${res.status}`);
    const json = (await res.json()) as { address: string };
    bridgeReady = true;
    bridgeGasAddress = json.address;
    setGasAddressDisplay(json.address);
    $('gas-status').textContent = `Bridge aktiv — Gas: ${json.address} (Schlüssel verlässt nicht den CLI-Dienst)`;
    log(`Bridge verbunden: ${json.address}`);
    syncStatusBoard();
  } catch (e) {
    bridgeReady = false;
    bridgeGasAddress = null;
    if (gasMode() === 'bridge') setGasAddressDisplay(null);
    $('gas-status').textContent = 'Bridge offline — npm run ui:bridge starten';
    log(`Bridge-Fehler: ${(e as Error).message}`);
    syncStatusBoard();
  }
});

$('btn-create-vault').addEventListener('click', async () => {
  const existing = $('vault-id').value.trim();
  if (existing.startsWith('0x') && existing.length > 10) {
    const ok = window.confirm(
      'Im Feld steht bereits eine Vault-ID. Ein neuer Tresor ist ein zweites, leeres Objekt.\n\nTrotzdem einen NEUEN Tresor erstellen?',
    );
    if (!ok) return;
  }
  const btn = $('btn-create-vault');
  btn.disabled = true;
  try {
    const hybrid = hybridKeys();
    const packageId = assertPackageId($('package-id').value.trim());
    const tx = new Transaction();
    tx.moveCall({
      target: `${packageId}::${MODULE}::create_vault`,
      typeArguments: [IOTA_TYPE],
      arguments: [
        tx.pure.vector('u8', [...hybrid.ed25519.publicKey]),
        tx.pure.vector('u8', [...hybrid.slhDsaSha2128s.publicKey]),
        tx.pure.u8(1),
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
    log(`Tresor erstellt. Digest: ${digest}`);
    await refreshVault();
    showStep(4);
  } catch (e) {
    log(`Fehler: ${(e as Error).message}`);
  } finally {
    btn.disabled = false;
  }
});

$('btn-deposit').addEventListener('click', async () => {
  const btn = $('btn-deposit');
  btn.disabled = true;
  try {
    const amountNanos = parseIotaToNanos($('deposit-amount').value);
    const vaultId = assertObjectId($('vault-id').value.trim(), 'Vault-ID');
    const packageId = assertPackageId($('package-id').value.trim());
    const tx = new Transaction();
    const [coin] = tx.splitCoins(tx.gas, [tx.pure.u64(amountNanos)]);
    tx.moveCall({
      target: `${packageId}::${MODULE}::deposit`,
      typeArguments: [IOTA_TYPE],
      arguments: [tx.object(vaultId), coin],
    });
    const digest = await runTx(tx);
    log(`Einzahlung OK: ${digest}`);
    await refreshVault();
    await refreshGasWalletBalance();
  } catch (e) {
    log(`Einzahlung fehlgeschlagen: ${(e as Error).message}`);
  } finally {
    btn.disabled = false;
  }
});

$('btn-withdraw').addEventListener('click', async () => {
  const btn = $('btn-withdraw');
  btn.disabled = true;
  try {
    const keys = hybridKeys();
    const vaultId = assertObjectId($('vault-id').value.trim(), 'Vault-ID');
    const packageId = assertPackageId($('package-id').value.trim());
    const recipient = assertIotaAddress($('withdraw-recipient').value, 'Empfänger');
    const amountNanos = parseIotaToNanos($('withdraw-amount').value);
    const nonce = await vaultNonce(vaultId);
    const sigs = dualSign(withdrawPayload(vaultId, recipient, amountNanos, nonce), keys);

    const tx = new Transaction();
    tx.moveCall({
      target: `${packageId}::${MODULE}::withdraw`,
      typeArguments: [IOTA_TYPE],
      arguments: [
        tx.object(vaultId),
        tx.pure.address(recipient),
        tx.pure.u64(amountNanos),
        tx.pure.vector('u8', [...sigs.ed25519Signature]),
        tx.pure.vector('u8', [...sigs.slhDsaSignature]),
      ],
    });
    log('Auszahlung senden (PQ-Verify kann dauern) …');
    const digest = await runTx(tx);
    log(`Auszahlung OK: ${digest}`);
    await refreshVault();
  } catch (e) {
    log(`Auszahlung fehlgeschlagen: ${(e as Error).message}`);
  } finally {
    btn.disabled = false;
  }
});

$('btn-stake').addEventListener('click', async () => {
  const btn = $('btn-stake');
  btn.disabled = true;
  try {
    const keys = hybridKeys();
    const vaultId = assertObjectId($('vault-id').value.trim(), 'Vault-ID');
    const packageId = assertPackageId($('package-id').value.trim());
    const validator = assertIotaAddress($('validator-address').value, 'Validator');
    const systemState = assertObjectId($('system-state-id').value.trim(), 'System-State');
    const amountNanos = parseIotaToNanos($('stake-amount').value);
    const nonce = await vaultNonce(vaultId);
    const sigs = dualSign(stakePayload(vaultId, validator, amountNanos, nonce), keys);

    const tx = new Transaction();
    tx.moveCall({
      target: `${packageId}::${MODULE}::stake_from_vault`,
      arguments: [
        tx.object(vaultId),
        tx.object(systemState),
        tx.pure.address(validator),
        tx.pure.u64(amountNanos),
        tx.pure.vector('u8', [...sigs.ed25519Signature]),
        tx.pure.vector('u8', [...sigs.slhDsaSignature]),
      ],
    });
    log('Stake senden …');
    const digest = await runTx(tx);
    log(`Stake OK: ${digest} — StakedIota-ID im Explorer unter Object Changes`);
    await refreshVault();
  } catch (e) {
    log(`Stake fehlgeschlagen: ${(e as Error).message}`);
  } finally {
    btn.disabled = false;
  }
});

$('btn-unstake').addEventListener('click', async () => {
  const btn = $('btn-unstake');
  btn.disabled = true;
  try {
    const keys = hybridKeys();
    const vaultId = assertObjectId($('vault-id').value.trim(), 'Vault-ID');
    const packageId = assertPackageId($('package-id').value.trim());
    const stakedId = assertObjectId($('staked-iota-id').value.trim(), 'StakedIota-ID');
    const systemState = assertObjectId($('system-state-id').value.trim(), 'System-State');
    const nonce = await vaultNonce(vaultId);
    const sigs = dualSign(unstakePayload(vaultId, stakedId, nonce), keys);

    const tx = new Transaction();
    tx.moveCall({
      target: `${packageId}::${MODULE}::unstake_to_vault`,
      arguments: [
        tx.object(vaultId),
        tx.object(systemState),
        tx.pure.id(stakedId),
        tx.pure.vector('u8', [...sigs.ed25519Signature]),
        tx.pure.vector('u8', [...sigs.slhDsaSignature]),
      ],
    });
    log('Unstake senden …');
    const digest = await runTx(tx);
    log(`Unstake OK: ${digest}`);
    await refreshVault();
  } catch (e) {
    log(`Unstake fehlgeschlagen: ${(e as Error).message}`);
  } finally {
    btn.disabled = false;
  }
});

$('btn-refresh').addEventListener('click', () => {
  refreshVault().catch((e) => log(String(e)));
  void refreshGasWalletBalance();
});

$('btn-clear-session').addEventListener('click', () => {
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
  log('Sitzung gelöscht (Schlüssel im Tab, Mnemonic, Profil-Spuren).');
});

$('package-id').value = DEFAULT_PACKAGE;
$('system-state-id').value = DEFAULT_SYSTEM_STATE;
restoreSession();
syncVaultKeyPanels();
$('gas-key-wrap').classList.toggle('hidden', gasMode() !== 'separate');
$('btn-load-gas-bridge').classList.toggle('hidden', gasMode() !== 'bridge');
syncRememberWarning();
syncGasWarnings();
syncStatusBoard();
log('Bereit. Standard: .pqvault-Profil — Mnemonic nur im Expertenmodus.');