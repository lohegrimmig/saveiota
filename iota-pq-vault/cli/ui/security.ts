const HEX_ADDR = /^0x[a-fA-F0-9]{64}$/;
const IOTAPRIVKEY = /^iotaprivkey1[a-z0-9]+$/;

/** Allow only public testnet RPC or local nodes — blocks arbitrary exfiltration endpoints. */
export function assertSafeRpcUrl(url: string): void {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    throw new Error('Ungültige RPC-URL');
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') {
    throw new Error('RPC muss http(s) sein');
  }
  const host = u.hostname.toLowerCase();
  const local = host === '127.0.0.1' || host === 'localhost';
  const testnet =
    host === 'api.testnet.iota.cafe' || host.endsWith('.testnet.iota.cafe');
  if (!local && !testnet) {
    throw new Error('RPC nur Testnet (*.testnet.iota.cafe) oder localhost erlaubt');
  }
}

export function assertIotaAddress(addr: string, label = 'Adresse'): string {
  const a = addr.trim();
  if (!HEX_ADDR.test(a)) throw new Error(`${label}: 32-Byte-Hex mit 0x erwartet`);
  return a.toLowerCase();
}

export function assertObjectId(id: string, label = 'Objekt-ID'): string {
  return assertIotaAddress(id, label);
}

export function assertIotaPrivateKey(key: string): void {
  const k = key.trim();
  if (!IOTAPRIVKEY.test(k)) throw new Error('Ungültiges iotaprivkey-Format');
}

export function assertPackageId(id: string): string {
  return assertObjectId(id, 'Package-ID');
}

/** Strip control chars from log lines (XSS hardening). */
export function sanitizeLogLine(s: string): string {
  return s.replace(/[^\x20-\x7E\u00A0-\u024F\n\r\t]/g, '?').slice(0, 2000);
}