/**
 * Published PQ-Vault packages (testnet). Extend this file after each publish so UI/CLI
 * can route legacy drains years later. See docs/VAULT_RELEASE_REGISTRY.md.
 */
export type VaultLayoutVersion = 1 | 2;

export type VaultNetwork = 'testnet' | 'mainnet';

export type VaultReleaseRecord = {
  /** Stable id for session storage / logs */
  slug: string;
  network: VaultNetwork;
  /** UTC calendar date when this bytecode was first published (approx. is fine). */
  publishedOn: string;
  packageId: string;
  layoutVersion: VaultLayoutVersion;
  /** Only for emptying existing vaults; do not create new vaults on this package. */
  drainOnly?: boolean;
  /** Optional demo vault for README/UI defaults (testnet). */
  exampleVaultId?: string;
  label: { en: string; de: string; es: string };
};

/** Newest entries first within each network. */
export const VAULT_RELEASES: VaultReleaseRecord[] = [
  {
    slug: 'testnet-v2-shared-fips205-2026-12',
    network: 'testnet',
    publishedOn: '2026-12-11',
    packageId: '0xd23994734585396ec2e5786a76e5ba25ae342c1caa9db3b5c71294fd3289acfb',
    layoutVersion: 2,
    exampleVaultId: '0x6269bfc4ce84ab3408963c5cd14caa657117cb7f17cd4ec865952459c6129c26',
    label: {
      en: '0.2.0 shared vault, fips205-move verifier',
      de: '0.2.0 Shared-Tresor, fips205-move-Verifier',
      es: '0.2.0 bóveda compartida, verificador fips205-move',
    },
  },
  {
    slug: 'testnet-v2-chain-id-2025-12',
    network: 'testnet',
    publishedOn: '2025-12-09',
    packageId: '0x0114ab53c95bc8b147b6fe5f756e85ff20febf08c47a92bd2616554c05017279',
    layoutVersion: 2,
    drainOnly: true,
    exampleVaultId: '0xabc10ba89c930a8f008b771e6e8ee4b4c3c890e600766450508181b061b8fbbe',
    label: {
      en: 'V2 with chain_id (protocol 42 prep)',
      de: 'V2 mit chain_id (Protokoll-42-Vorbereitung)',
      es: 'V2 con chain_id (prep. protocolo 42)',
    },
  },
  {
    slug: 'testnet-v1-initial-2025-11',
    network: 'testnet',
    publishedOn: '2025-11-15',
    packageId: '0x754fdf30eb96541af04943c4d4d5a90a4d6598b4d9a8de029e49c1b46a65bc06',
    layoutVersion: 1,
    drainOnly: true,
    exampleVaultId: '0x0169c77441ca45524d0486eeb7a7ab6d4a9d0401851b29b18f029534c14a9b36',
    label: {
      en: 'V1 initial PoC (no chain_id)',
      de: 'V1 erstes PoC (ohne chain_id)',
      es: 'V1 PoC inicial (sin chain_id)',
    },
  },
];

export function releasesForNetwork(network: VaultNetwork = 'testnet'): VaultReleaseRecord[] {
  return VAULT_RELEASES.filter((r) => r.network === network);
}

export function latestRelease(network: VaultNetwork = 'testnet'): VaultReleaseRecord {
  const list = releasesForNetwork(network);
  if (!list.length) throw new Error(`No vault releases for network ${network}`);
  return list[0];
}

export function findReleaseBySlug(slug: string): VaultReleaseRecord | undefined {
  return VAULT_RELEASES.find((r) => r.slug === slug);
}

export function findReleaseByPackageId(packageId: string): VaultReleaseRecord | undefined {
  const norm = packageId.trim().toLowerCase();
  return VAULT_RELEASES.find((r) => r.packageId.toLowerCase() === norm);
}

export function inferLayoutVersion(
  fields: Record<string, unknown>,
  packageId: string,
): VaultLayoutVersion {
  const raw = fields?.chain_id;
  if (Array.isArray(raw)) return 2;
  const registered = findReleaseByPackageId(packageId);
  if (registered) return registered.layoutVersion;
  return 1;
}

type LocaleKey = 'en' | 'de' | 'es';

export function formatReleaseOptionLabel(
  release: VaultReleaseRecord,
  locale: LocaleKey,
): string {
  const d = new Date(`${release.publishedOn}T12:00:00Z`);
  const when = d.toLocaleDateString(locale === 'de' ? 'de-DE' : locale === 'es' ? 'es-ES' : 'en-GB', {
    year: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  const layout = `V${release.layoutVersion}`;
  const drain =
    locale === 'de'
      ? release.drainOnly
        ? ' · nur Leeren'
        : ''
      : locale === 'es'
        ? release.drainOnly
          ? ' · solo vaciar'
          : ''
        : release.drainOnly
          ? ' · drain only'
          : '';
  return `≈ ${when} · ${layout} · ${release.label[locale]}${drain}`;
}