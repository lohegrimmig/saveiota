import { IotaClient } from '@iota/iota-sdk/client';
import {
  findReleaseByPackageId,
  findReleaseBySlug,
  inferLayoutVersion,
  type VaultLayoutVersion,
  type VaultReleaseRecord,
} from './vault-release-registry.js';
import { stakePayload, unstakePayload, withdrawPayload } from './payloads.js';
import { stakePayloadV1, unstakePayloadV1, withdrawPayloadV1 } from './payloads-v1.js';
import { signingChainIdForVault } from './vault-chain-id.js';

export type { VaultLayoutVersion };

export type VaultOperationContext = {
  version: VaultLayoutVersion;
  /** Package that created this vault object (from on-chain type). */
  packageId: string;
  fields: Record<string, unknown>;
  chainId?: Uint8Array;
};

export function packageIdFromVaultType(objectType: string): string {
  const m = /^(0x[0-9a-fA-F]+)::/.exec(objectType.trim());
  if (!m) throw new Error(`Cannot read package id from object type: ${objectType}`);
  return m[1];
}

function normalizePkg(id: string): string {
  return id.trim().toLowerCase();
}

export async function resolveVaultOperation(
  client: IotaClient,
  vaultId: string,
  eraHint?: VaultReleaseRecord,
): Promise<VaultOperationContext> {
  // `showType` is required: without it the RPC omits `data.type` and we would silently fall back to
  // the era hint instead of the package the vault was actually created by.
  const vaultObj = await client.getObject({ id: vaultId, options: { showContent: true, showType: true } });
  const content = vaultObj.data?.content as { type?: string } | undefined;
  const objectType = vaultObj.data?.type ?? content?.type;
  let packageId: string;
  if (objectType) {
    packageId = packageIdFromVaultType(objectType);
  } else if (eraHint) {
    packageId = eraHint.packageId;
  } else {
    throw new Error('Vault object type missing from RPC — pick vault era (publish date) or fix RPC');
  }

  if (eraHint && normalizePkg(eraHint.packageId) !== normalizePkg(packageId)) {
    throw new Error(
      `Vault era mismatch: on-chain package is ${packageId}, but selected era expects ${eraHint.packageId}. ` +
        'Choose the publish period matching this vault object.',
    );
  }

  const fields = (vaultObj.data?.content as { fields?: Record<string, unknown> })?.fields ?? {};
  const version = inferLayoutVersion(fields, packageId);
  if (version === 1) {
    return { version: 1, packageId, fields };
  }
  const chainId = await signingChainIdForVault(client, vaultId);
  const registered = findReleaseByPackageId(packageId);
  if (registered && registered.layoutVersion !== 2) {
    throw new Error(
      `Package ${packageId} is not registered as V2 — update vault-release-registry.ts after publish`,
    );
  }
  return { version: 2, packageId, fields, chainId };
}

export function releaseHintFromEraSlug(slug: string | undefined): VaultReleaseRecord | undefined {
  if (!slug || slug === 'auto') return undefined;
  return findReleaseBySlug(slug);
}

/** Warn if UI/env package id disagrees with the vault’s publishing package. */
export function assertPackageMatchesVault(
  ctx: VaultOperationContext,
  uiPackageId: string | undefined,
): void {
  if (!uiPackageId?.trim()) return;
  if (normalizePkg(uiPackageId) !== normalizePkg(ctx.packageId)) {
    throw new Error(
      `Package ID mismatch: vault was published under ${ctx.packageId}, but UI/env has ${uiPackageId.trim()}. ` +
        'For V1 vaults the package field is set automatically on refresh.',
    );
  }
}

export function buildWithdrawPayload(
  ctx: VaultOperationContext,
  vaultId: string,
  recipient: string,
  amount: bigint,
  nonce: bigint,
): Uint8Array {
  return ctx.version === 1
    ? withdrawPayloadV1(vaultId, recipient, amount, nonce)
    : withdrawPayload(vaultId, recipient, amount, nonce, ctx.chainId!);
}

export function buildStakePayload(
  ctx: VaultOperationContext,
  vaultId: string,
  validator: string,
  amount: bigint,
  nonce: bigint,
): Uint8Array {
  return ctx.version === 1
    ? stakePayloadV1(vaultId, validator, amount, nonce)
    : stakePayload(vaultId, validator, amount, nonce, ctx.chainId!);
}

export function buildUnstakePayload(
  ctx: VaultOperationContext,
  vaultId: string,
  stakedIotaId: string,
  nonce: bigint,
): Uint8Array {
  return ctx.version === 1
    ? unstakePayloadV1(vaultId, stakedIotaId, nonce)
    : unstakePayload(vaultId, stakedIotaId, nonce, ctx.chainId!);
}
