// EXPERIMENTAL PROOF-OF-CONCEPT - NOT CRYPTOGRAPHICALLY AUDITED.
// FOR IOTA TESTNET AND RESEARCH USE ONLY. DO NOT USE WITH REAL MAINNET FUNDS.

/// Hybrid Ed25519 + SLH-DSA-SHA2-128s cold-storage vault with native in-vault staking.
#[allow(duplicate_alias)]
module iota_pq_vault::pq_vault;

use std::bcs;
use iota::address;
use iota::balance::{Self, Balance};
use iota::coin::{Self, Coin};
use iota::ed25519;
use iota::event;
use iota::iota::IOTA;
use iota::object::{Self, ID, UID};
use iota::object_table::{Self, ObjectTable};
use iota::transfer;
use iota::tx_context::TxContext;
use iota_system::iota_system::{Self, IotaSystemState};
use iota_system::staking_pool::StakedIota;
use iota_pq_vault::slh_dsa_sha2_128s;

// ── scheme identifiers ───────────────────────────────────────────────────────
const SCHEME_ED25519_PLUS_SLH_DSA_SHA2_128S: u8 = 1;

/// Public scheme id for off-chain tooling (`1` = hybrid Ed25519 + SLH-DSA-SHA2-128s).
public fun scheme_ed25519_plus_slh_dsa_sha2_128s(): u8 { SCHEME_ED25519_PLUS_SLH_DSA_SHA2_128S }

const ED25519_PK_LEN: u64 = 32;
const SLH_DSA_PK_LEN: u64 = 32;
const ED25519_SIG_LEN: u64 = 64;
const SLH_DSA_SIG_LEN: u64 = 7856;
const CHAIN_IDENTIFIER_LEN: u64 = 32;

// ── errors ───────────────────────────────────────────────────────────────────
const EBadEd25519PkLen: u64 = 1;
const EBadSlhPkLen: u64 = 2;
const EUnknownScheme: u64 = 3;
const EZeroAmount: u64 = 4;
const EInsufficientBalance: u64 = 5;
const EBadEd25519SigLen: u64 = 6;
const EBadSlhSigLen: u64 = 7;
const EInvalidEd25519: u64 = 8;
const EInvalidSlhDsa: u64 = 9;
const EStakedPositionMissing: u64 = 10;
const EBadChainIdentifierLen: u64 = 11;

// ── vault object ─────────────────────────────────────────────────────────────
/// Shared vault (`has key` only — not `store`) so `public_transfer` / `public_share_object`
/// cannot be applied by other modules.
///
/// Since V2.1 `create_vault` *shares* the vault: any address may submit a transaction that
/// touches it, and authority comes **only** from the hybrid Ed25519 + SLH-DSA signatures.
/// This removes the classical gas key as a single point of failure (loss of the gas key no
/// longer freezes the vault; a quantum attacker who recovers the gas key cannot hold it hostage).
/// Vaults created before V2.1 remain address-owned by their creator (see docs/V2_MIGRATION.md).
public struct PQVault<phantom T> has key {
    id: UID,
    /// Creator address (informational only — grants **no** authority over the vault).
    owner: address,
    /// Genesis checkpoint digest bytes (32) for this network, fixed at `create_vault`.
    chain_id: vector<u8>,
    ed25519_pk: vector<u8>,
    slh_dsa_pk: vector<u8>,
    scheme_id: u8,
    nonce: u64,
    balance: Balance<T>,
    staked_positions: ObjectTable<ID, StakedIota>,
}

public struct VaultCreated has copy, drop {
    vault_id: ID,
    owner: address,
    scheme_id: u8,
}

public struct Deposited has copy, drop {
    vault_id: ID,
    amount: u64,
}

public struct Withdrew has copy, drop {
    vault_id: ID,
    recipient: address,
    amount: u64,
    nonce: u64,
}

public struct StakedFromVault has copy, drop {
    vault_id: ID,
    validator: address,
    amount: u64,
    staked_iota_id: ID,
    nonce: u64,
}

public struct UnstakedToVault has copy, drop {
    vault_id: ID,
    staked_iota_id: ID,
    amount: u64,
    nonce: u64,
}

public struct KeysRotated has copy, drop {
    vault_id: ID,
    scheme_id: u8,
    nonce: u64,
}

// ── lifecycle ────────────────────────────────────────────────────────────────

/// Instantiate an empty hybrid PQ vault as a **shared object** (see `PQVault` docs).
/// `chain_id` must be the 32-byte genesis checkpoint digest for this network (see CLI `fetchChainIdBytes`).
public entry fun create_vault<T>(
    ed25519_pk: vector<u8>,
    slh_dsa_pk: vector<u8>,
    scheme_id: u8,
    chain_id: vector<u8>,
    ctx: &mut TxContext,
) {
    assert!(ed25519_pk.length() == ED25519_PK_LEN, EBadEd25519PkLen);
    assert!(slh_dsa_pk.length() == SLH_DSA_PK_LEN, EBadSlhPkLen);
    assert!(scheme_id == SCHEME_ED25519_PLUS_SLH_DSA_SHA2_128S, EUnknownScheme);
    assert!(chain_id.length() == CHAIN_IDENTIFIER_LEN, EBadChainIdentifierLen);

    let vault = PQVault<T> {
        id: object::new(ctx),
        owner: ctx.sender(),
        chain_id,
        ed25519_pk,
        slh_dsa_pk,
        scheme_id,
        nonce: 0,
        balance: balance::zero(),
        staked_positions: object_table::new(ctx),
    };
    let vault_id = object::id(&vault);
    event::emit(VaultCreated { vault_id, owner: vault.owner, scheme_id });
    transfer::share_object(vault);
}

/// Anyone may top up the vault balance (funds remain PQ-gated on exit).
public entry fun deposit<T>(vault: &mut PQVault<T>, coin: Coin<T>, _ctx: &mut TxContext) {
    let amount = coin::value(&coin);
    balance::join(&mut vault.balance, coin::into_balance(coin));
    event::emit(Deposited { vault_id: object::id(vault), amount });
}

// ── signature-gated operations ─────────────────────────────────────────────

public entry fun withdraw<T>(
    vault: &mut PQVault<T>,
    recipient: address,
    amount: u64,
    ed25519_sig: vector<u8>,
    slh_dsa_sig: vector<u8>,
    ctx: &mut TxContext,
) {
    assert!(amount > 0, EZeroAmount);
    assert!(balance::value(&vault.balance) >= amount, EInsufficientBalance);

    let payload = withdraw_signing_payload(vault, recipient, amount);
    assert_hybrid_auth(vault, payload, ed25519_sig, slh_dsa_sig);

    let nonce_used = vault.nonce - 1;
    event::emit(Withdrew {
        vault_id: object::id(vault),
        recipient,
        amount,
        nonce: nonce_used,
    });
    transfer::public_transfer(coin::from_balance(balance::split(&mut vault.balance, amount), ctx), recipient);
}

public entry fun stake_from_vault(
    vault: &mut PQVault<IOTA>,
    system_state: &mut IotaSystemState,
    validator_address: address,
    amount: u64,
    ed25519_sig: vector<u8>,
    slh_dsa_sig: vector<u8>,
    ctx: &mut TxContext,
) {
    assert!(amount > 0, EZeroAmount);
    assert!(balance::value(&vault.balance) >= amount, EInsufficientBalance);

    let payload = stake_signing_payload(vault, validator_address, amount);
    assert_hybrid_auth(vault, payload, ed25519_sig, slh_dsa_sig);

    let stake_coin = coin::from_balance(balance::split(&mut vault.balance, amount), ctx);
    let staked_iota = iota_system::request_add_stake_non_entry(
        system_state,
        stake_coin,
        validator_address,
        ctx,
    );
    let staked_iota_id = object::id(&staked_iota);
    object_table::add(&mut vault.staked_positions, staked_iota_id, staked_iota);

    let nonce_used = vault.nonce - 1;
    event::emit(StakedFromVault {
        vault_id: object::id(vault),
        validator: validator_address,
        amount,
        staked_iota_id,
        nonce: nonce_used,
    });
}

public entry fun unstake_to_vault(
    vault: &mut PQVault<IOTA>,
    system_state: &mut IotaSystemState,
    staked_iota_id: ID,
    ed25519_sig: vector<u8>,
    slh_dsa_sig: vector<u8>,
    ctx: &mut TxContext,
) {
    assert!(object_table::contains(&vault.staked_positions, staked_iota_id), EStakedPositionMissing);

    let payload = unstake_signing_payload(vault, staked_iota_id);
    assert_hybrid_auth(vault, payload, ed25519_sig, slh_dsa_sig);

    let staked_iota = object_table::remove(&mut vault.staked_positions, staked_iota_id);
    let withdrawn = iota_system::request_withdraw_stake_non_entry(system_state, staked_iota, ctx);
    let amount = balance::value(&withdrawn);
    balance::join(&mut vault.balance, withdrawn);

    let nonce_used = vault.nonce - 1;
    event::emit(UnstakedToVault {
        vault_id: object::id(vault),
        staked_iota_id,
        amount,
        nonce: nonce_used,
    });
}

public entry fun rotate_keys<T>(
    vault: &mut PQVault<T>,
    new_ed25519_pk: vector<u8>,
    new_slh_dsa_pk: vector<u8>,
    new_scheme_id: u8,
    ed25519_sig: vector<u8>,
    slh_dsa_sig: vector<u8>,
    _ctx: &mut TxContext,
) {
    assert!(new_ed25519_pk.length() == ED25519_PK_LEN, EBadEd25519PkLen);
    assert!(new_slh_dsa_pk.length() == SLH_DSA_PK_LEN, EBadSlhPkLen);
    assert!(new_scheme_id == SCHEME_ED25519_PLUS_SLH_DSA_SHA2_128S, EUnknownScheme);

    let payload = rotate_keys_signing_payload(
        vault,
        &new_ed25519_pk,
        &new_slh_dsa_pk,
        vault.nonce,
    );
    assert_hybrid_auth(vault, payload, ed25519_sig, slh_dsa_sig);

    vault.ed25519_pk = new_ed25519_pk;
    vault.slh_dsa_pk = new_slh_dsa_pk;
    vault.scheme_id = new_scheme_id;

    let nonce_used = vault.nonce - 1;
    event::emit(KeysRotated {
        vault_id: object::id(vault),
        scheme_id: new_scheme_id,
        nonce: nonce_used,
    });
}

// ── canonical signing payloads (off-chain + CLI must match byte-for-byte) ────

public fun withdraw_signing_payload<T>(vault: &PQVault<T>, recipient: address, amount: u64): vector<u8> {
    let mut out = vector[];
    append_bytes(&mut out, b"IOTA_PQ_VAULT_V2");
    append_chain_id(&mut out, &vault.chain_id);
    append_bytes(&mut out, object::id_bytes(vault));
    append_bytes(&mut out, address::to_bytes(recipient));
    append_bytes(&mut out, bcs::to_bytes(&amount));
    append_bytes(&mut out, bcs::to_bytes(&vault.nonce));
    out
}

public fun stake_signing_payload(vault: &PQVault<IOTA>, validator_address: address, amount: u64): vector<u8> {
    let mut out = vector[];
    append_bytes(&mut out, b"IOTA_PQ_VAULT_STAKE_V2");
    append_chain_id(&mut out, &vault.chain_id);
    append_bytes(&mut out, object::id_bytes(vault));
    append_bytes(&mut out, address::to_bytes(validator_address));
    append_bytes(&mut out, bcs::to_bytes(&amount));
    append_bytes(&mut out, bcs::to_bytes(&vault.nonce));
    out
}

public fun unstake_signing_payload<T>(vault: &PQVault<T>, staked_iota_id: ID): vector<u8> {
    let mut out = vector[];
    append_bytes(&mut out, b"IOTA_PQ_VAULT_UNSTAKE_V2");
    append_chain_id(&mut out, &vault.chain_id);
    append_bytes(&mut out, object::id_bytes(vault));
    append_bytes(&mut out, object::id_to_bytes(&staked_iota_id));
    append_bytes(&mut out, bcs::to_bytes(&vault.nonce));
    out
}

public fun rotate_keys_signing_payload<T>(
    vault: &PQVault<T>,
    new_ed25519_pk: &vector<u8>,
    new_slh_dsa_pk: &vector<u8>,
    nonce: u64,
): vector<u8> {
    let mut out = vector[];
    append_bytes(&mut out, b"IOTA_PQ_VAULT_ROTATE_V2");
    append_chain_id(&mut out, &vault.chain_id);
    append_bytes(&mut out, object::id_bytes(vault));
    append_bytes(&mut out, *new_ed25519_pk);
    append_bytes(&mut out, *new_slh_dsa_pk);
    append_bytes(&mut out, bcs::to_bytes(&nonce));
    out
}

// ── getters ──────────────────────────────────────────────────────────────────

public fun owner<T>(vault: &PQVault<T>): address { vault.owner }
public fun chain_id<T>(vault: &PQVault<T>): &vector<u8> { &vault.chain_id }
public fun nonce<T>(vault: &PQVault<T>): u64 { vault.nonce }
public fun scheme_id<T>(vault: &PQVault<T>): u8 { vault.scheme_id }
public fun ed25519_pk<T>(vault: &PQVault<T>): &vector<u8> { &vault.ed25519_pk }
public fun slh_dsa_pk<T>(vault: &PQVault<T>): &vector<u8> { &vault.slh_dsa_pk }
public fun balance_value<T>(vault: &PQVault<T>): u64 { balance::value(&vault.balance) }
public fun staked_positions_length(vault: &PQVault<IOTA>): u64 {
    object_table::length(&vault.staked_positions)
}
public fun has_staked_position(vault: &PQVault<IOTA>, id: ID): bool {
    object_table::contains(&vault.staked_positions, id)
}

// ── internal hybrid verification (fail-fast order) ───────────────────────────

fun assert_hybrid_auth<T>(
    vault: &mut PQVault<T>,
    payload: vector<u8>,
    ed25519_sig: vector<u8>,
    slh_dsa_sig: vector<u8>,
) {
    assert!(ed25519_sig.length() == ED25519_SIG_LEN, EBadEd25519SigLen);
    assert!(slh_dsa_sig.length() == SLH_DSA_SIG_LEN, EBadSlhSigLen);
    assert!(
        ed25519::ed25519_verify(&ed25519_sig, &vault.ed25519_pk, &payload),
        EInvalidEd25519,
    );
    assert!(
        slh_dsa_sha2_128s::verify(&vault.slh_dsa_pk, &payload, &slh_dsa_sig),
        EInvalidSlhDsa,
    );
    vault.nonce = vault.nonce + 1;
}

fun append_bytes(dst: &mut vector<u8>, src: vector<u8>) {
    let mut i = 0;
    let n = src.length();
    while (i < n) {
        dst.push_back(src[i]);
        i = i + 1;
    };
}

fun append_chain_id(dst: &mut vector<u8>, chain_id: &vector<u8>) {
    assert!(chain_id.length() == CHAIN_IDENTIFIER_LEN, EBadChainIdentifierLen);
    append_bytes(dst, *chain_id);
}

// ── test-only helpers (not deployed in production builds) ────────────────────

#[test_only]
public fun deliver_vault_for_testing<T>(vault: PQVault<T>, recipient: address) {
    transfer::transfer(vault, recipient);
}

#[test_only]
public fun share_vault_for_testing<T>(vault: PQVault<T>) {
    transfer::share_object(vault);
}

#[test_only]
public fun fund_for_testing<T>(vault: &mut PQVault<T>, coin: Coin<T>) {
    balance::join(&mut vault.balance, coin::into_balance(coin));
}

#[test_only]
public fun rotate_keys_with_payload_for_testing<T>(
    vault: &mut PQVault<T>,
    new_ed25519_pk: vector<u8>,
    new_slh_dsa_pk: vector<u8>,
    new_scheme_id: u8,
    payload: vector<u8>,
    ed25519_sig: vector<u8>,
    slh_dsa_sig: vector<u8>,
) {
    assert!(new_ed25519_pk.length() == ED25519_PK_LEN, EBadEd25519PkLen);
    assert!(new_slh_dsa_pk.length() == SLH_DSA_PK_LEN, EBadSlhPkLen);
    assert!(new_scheme_id == SCHEME_ED25519_PLUS_SLH_DSA_SHA2_128S, EUnknownScheme);
    assert_hybrid_auth(vault, payload, ed25519_sig, slh_dsa_sig);
    vault.ed25519_pk = new_ed25519_pk;
    vault.slh_dsa_pk = new_slh_dsa_pk;
    vault.scheme_id = new_scheme_id;
}

#[test_only]
public fun new_vault_for_testing<T>(
    chain_id: vector<u8>,
    ed25519_pk: vector<u8>,
    slh_dsa_pk: vector<u8>,
    ctx: &mut TxContext,
): PQVault<T> {
    assert!(chain_id.length() == CHAIN_IDENTIFIER_LEN, EBadChainIdentifierLen);
    PQVault<T> {
        id: object::new(ctx),
        owner: ctx.sender(),
        chain_id,
        ed25519_pk,
        slh_dsa_pk,
        scheme_id: SCHEME_ED25519_PLUS_SLH_DSA_SHA2_128S,
        nonce: 0,
        balance: balance::zero(),
        staked_positions: object_table::new(ctx),
    }
}

/// Exercises the same fail-fast hybrid path as production `withdraw`, but accepts an
/// explicit payload so tests can use off-chain pre-signed vectors.
#[test_only]
public fun withdraw_with_payload_for_testing<T>(
    vault: &mut PQVault<T>,
    recipient: address,
    amount: u64,
    payload: vector<u8>,
    ed25519_sig: vector<u8>,
    slh_dsa_sig: vector<u8>,
    ctx: &mut TxContext,
) {
    assert!(amount > 0, EZeroAmount);
    assert!(balance::value(&vault.balance) >= amount, EInsufficientBalance);
    assert_hybrid_auth(vault, payload, ed25519_sig, slh_dsa_sig);
    transfer::public_transfer(coin::from_balance(balance::split(&mut vault.balance, amount), ctx), recipient);
}

#[test_only]
public fun stake_with_payload_for_testing(
    vault: &mut PQVault<IOTA>,
    system_state: &mut IotaSystemState,
    validator_address: address,
    amount: u64,
    payload: vector<u8>,
    ed25519_sig: vector<u8>,
    slh_dsa_sig: vector<u8>,
    ctx: &mut TxContext,
) {
    assert!(amount > 0, EZeroAmount);
    assert!(balance::value(&vault.balance) >= amount, EInsufficientBalance);
    assert_hybrid_auth(vault, payload, ed25519_sig, slh_dsa_sig);
    let stake_coin = coin::from_balance(balance::split(&mut vault.balance, amount), ctx);
    let staked_iota = iota_system::request_add_stake_non_entry(
        system_state,
        stake_coin,
        validator_address,
        ctx,
    );
    object_table::add(&mut vault.staked_positions, object::id(&staked_iota), staked_iota);
}

#[test_only]
public fun unstake_with_payload_for_testing(
    vault: &mut PQVault<IOTA>,
    system_state: &mut IotaSystemState,
    staked_iota_id: ID,
    payload: vector<u8>,
    ed25519_sig: vector<u8>,
    slh_dsa_sig: vector<u8>,
    ctx: &mut TxContext,
) {
    assert!(object_table::contains(&vault.staked_positions, staked_iota_id), EStakedPositionMissing);
    assert_hybrid_auth(vault, payload, ed25519_sig, slh_dsa_sig);
    let staked_iota = object_table::remove(&mut vault.staked_positions, staked_iota_id);
    let withdrawn = iota_system::request_withdraw_stake_non_entry(system_state, staked_iota, ctx);
    balance::join(&mut vault.balance, withdrawn);
}