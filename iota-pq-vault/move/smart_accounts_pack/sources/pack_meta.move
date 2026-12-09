// Optional Smart Accounts update pack (metadata only in v0.1).
// Gas-SA / framework SmartAccount wiring lives in CLI/UI until testnet flags are stable.

module iota_pq_vault_sa::pack_meta;

const PACK_VERSION: u64 = 1;

public fun pack_version(): u64 {
    PACK_VERSION
}