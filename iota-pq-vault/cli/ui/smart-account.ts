import { toHex } from '@iota/iota-sdk/utils';
import { listSmartAccountsByPublicKey } from '@cli/smart-account/rpc.js';
import {
  setSmartAccountPackEnabledInBrowser,
  smartAccountPackEnabledInBrowser,
} from '@cli/smart-account/flags.js';
import { t } from './i18n.js';

type ClientFactory = () => import('@iota/iota-sdk/client').IotaClient;
type LogFn = (line: string) => void;

export function applySmartAccountPackUrlFlag(): void {
  if (new URLSearchParams(window.location.search).get('smartAccount') === '1') {
    setSmartAccountPackEnabledInBrowser(true);
  }
}

export function initSmartAccountPanel(opts: {
  $: <T extends HTMLElement>(id: string) => T;
  rpcUrl: () => string;
  client: ClientFactory;
  log: LogFn;
  gasPublicKeyHex: () => Promise<string | null>;
}): void {
  applySmartAccountPackUrlFlag();
  const panel = opts.$('smart-account-pack');
  const enabled = smartAccountPackEnabledInBrowser();
  panel.classList.toggle('hidden', !enabled);
  if (!enabled) return;

  opts.$('btn-smart-account-query').addEventListener('click', async () => {
    const btn = opts.$('btn-smart-account-query');
    btn.disabled = true;
    try {
      const pk = await opts.gasPublicKeyHex();
      if (!pk) {
        opts.log(t('sa.noGasKey'));
        return;
      }
      const res = await listSmartAccountsByPublicKey(opts.rpcUrl(), pk);
      if (res.status === 'ok') {
        opts.$('smart-account-ids').textContent =
          res.ids.length > 0 ? res.ids.join('\n') : t('sa.noneFound');
        opts.log(t('sa.queryOk', { n: String(res.ids.length) }));
      } else if (res.status === 'unsupported') {
        opts.$('smart-account-ids').textContent = res.message;
        opts.log(t('sa.unsupported'));
      } else {
        opts.log(`${t('sa.error')} ${res.message}`);
      }
    } catch (e) {
      opts.log(`${t('sa.error')} ${(e as Error).message}`);
    } finally {
      btn.disabled = false;
    }
  });
}

/** Hex Ed25519 public key (32 bytes) for SA lookup — from gas keypair when available. */
export async function publicKeyHexFromEd25519Keypair(
  getKeypair: () => Promise<import('@iota/iota-sdk/keypairs/ed25519').Ed25519Keypair>,
): Promise<string | null> {
  try {
    const kp = await getKeypair();
    return toHex(kp.getPublicKey().toIotaBytes());
  } catch {
    return null;
  }
}