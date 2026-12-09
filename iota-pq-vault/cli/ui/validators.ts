import type { IotaClient } from '@iota/iota-sdk/client';

export interface ValidatorOption {
  address: string;
  label: string;
}

function formatPoolIota(nanos: bigint): string {
  const whole = nanos / 1_000_000_000n;
  const frac = nanos % 1_000_000_000n;
  if (frac === 0n) return `${whole}`;
  const fracStr = frac.toString().padStart(9, '0').replace(/0+$/, '');
  return `${whole}.${fracStr}`;
}

/** Active validators from latest system state (Testnet RPC). */
export async function fetchActiveValidatorOptions(client: IotaClient): Promise<ValidatorOption[]> {
  const state = await client.getLatestIotaSystemState();
  const sorted = [...state.activeValidators].sort(
    (a, b) => Number(BigInt(b.votingPower) - BigInt(a.votingPower)),
  );
  return sorted.map((v) => {
    const name = (v.name || '').trim() || 'Validator';
    const stake = formatPoolIota(BigInt(v.stakingPoolIotaBalance));
    return {
      address: v.iotaAddress,
      label: `${name} — Pool ${stake} IOTA`,
    };
  });
}