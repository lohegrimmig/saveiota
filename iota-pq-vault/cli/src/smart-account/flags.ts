/** Feature gate for the optional Smart Accounts update pack (off by default). */

export const SMART_ACCOUNT_STORAGE_KEY = 'iota_pq_vault_smart_account';

export function smartAccountPackEnabledInBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).get('smartAccount') === '1') return true;
  return window.localStorage.getItem(SMART_ACCOUNT_STORAGE_KEY) === '1';
}

export function setSmartAccountPackEnabledInBrowser(on: boolean): void {
  if (typeof window === 'undefined') return;
  if (on) window.localStorage.setItem(SMART_ACCOUNT_STORAGE_KEY, '1');
  else window.localStorage.removeItem(SMART_ACCOUNT_STORAGE_KEY);
}

export function smartAccountPackEnabledInCli(): boolean {
  return process.env.IOTA_PQ_VAULT_SMART_ACCOUNT === '1';
}