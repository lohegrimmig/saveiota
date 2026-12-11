import { t } from './i18n.js';

const HEX_ADDR = /^0x[a-fA-F0-9]{64}$/;
const IOTAPRIVKEY = /^iotaprivkey1[a-z0-9]+$/;

/** Allow only public testnet RPC or local nodes — blocks arbitrary exfiltration endpoints. */
export function assertSafeRpcUrl(url: string): void {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    throw new Error(t('errors.invalidRpc'));
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') {
    throw new Error(t('errors.rpcProtocol'));
  }
  const host = u.hostname.toLowerCase();
  const local = host === '127.0.0.1' || host === 'localhost';
  const testnet =
    host === 'api.testnet.iota.cafe' || host.endsWith('.testnet.iota.cafe');
  if (!local && !testnet) {
    throw new Error(t('errors.rpcHost'));
  }
}

export function assertIotaAddress(addr: string, label?: string): string {
  const a = addr.trim();
  const lab = label ?? t('label.gasAddress');
  if (!HEX_ADDR.test(a)) throw new Error(t('errors.addrFormat', { label: lab }));
  return a.toLowerCase();
}

export function assertObjectId(id: string, label?: string): string {
  return assertIotaAddress(id, label ?? t('label.vaultId'));
}

export function assertIotaPrivateKey(key: string): void {
  const k = key.trim();
  if (!IOTAPRIVKEY.test(k)) throw new Error(t('errors.privkeyFormat'));
}

export function assertPackageId(id: string): string {
  return assertObjectId(id, t('field.package'));
}

/** Strip control chars from log lines (XSS hardening). */
export function sanitizeLogLine(s: string): string {
  // Allow typographic punctuation (U+2010–U+2027: dashes, quotes, bullet, ellipsis); bidi controls
  // (U+202A–U+202E) and line/paragraph separators stay replaced.
  return s.replace(/[^\x20-\x7E\u00A0-\u024F\u2010-\u2027\n\r\t]/g, '?').slice(0, 2000);
}