/// Gas micro-benchmark: `std::hash::sha2_256` vs `iota::hash::blake2b256`.
///
/// Question being answered (Discord feedback): "Did you try blake instead of sha?"
///
/// Every `thash_*` function replays the hot loop of the SLH-DSA verifier
/// (`slh_dsa_sha2_128s::chain`) byte-for-byte:
///     buf := prefix(64) ++ adrs(22) ++ tmp(16)   // 102-byte input
///     tmp := truncate16(H(buf))
/// so that `thash_sha2(2099) - thash_blake2b(2099)` approximates what swapping
/// the hash would save per SLH-DSA-128s verify (~2,099 thash calls).
///
/// `thash_baseline` runs the same loop *without* hashing, so the pure hash
/// share of the cost can be isolated:
///     hash_share = thash_X(n) - thash_baseline(n)
///
/// `raw_*` hash a fixed `len`-byte buffer `iters` times (input-size scaling:
/// 102 B = thash, 224 B = FORS T_k, 624 B ≈ WOTS T_len).
///
/// Functions return the final digest so results are observable via devInspect
/// and cannot be treated as dead code. Nothing here touches state.
module iota_pq_hash_bench::hash_bench;

use iota::hash as iota_hash;
use std::hash as std_hash;

const PREFIX_LEN: u64 = 64; // pk_seed(16) || toByte(0, 48)
const ADRS_LEN: u64 = 22;   // compressed ADRS (SHA2 variants)
const N: u64 = 16;          // SLH-DSA-128 security parameter

/// Recommended `iters` to mirror one SLH-DSA-SHA2-128s verify.
const THASH_CALLS_PER_VERIFY: u64 = 2099;

public fun thash_calls_per_verify(): u64 { THASH_CALLS_PER_VERIFY }

// ── fixtures ───────────────────────────────────────────────────────────────

fun filled(len: u64, seed: u8): vector<u8> {
    let mut v = vector[];
    let mut i: u64 = 0;
    while (i < len) {
        v.push_back(((i % 256) as u8) ^ seed);
        i = i + 1;
    };
    v
}

fun write_u32_be(v: &mut vector<u8>, off: u64, x: u32) {
    *v.borrow_mut(off) = ((x >> 24) & 0xff) as u8;
    *v.borrow_mut(off + 1) = ((x >> 16) & 0xff) as u8;
    *v.borrow_mut(off + 2) = ((x >> 8) & 0xff) as u8;
    *v.borrow_mut(off + 3) = (x & 0xff) as u8;
}

fun truncate_n(h: &mut vector<u8>) {
    let mut k: u64 = 0;
    while (k < 32 - N) { h.pop_back(); k = k + 1 };
}

// ── thash-pattern loops (mirror slh_dsa_sha2_128s::chain) ──────────────────

/// SHA-256 variant (current verifier).
public fun thash_sha2(iters: u64): vector<u8> {
    let prefix = filled(PREFIX_LEN, 0x5a);
    let mut adrs = filled(ADRS_LEN, 0x00);
    let mut tmp = filled(N, 0xa5);
    let mut j: u64 = 0;
    while (j < iters) {
        write_u32_be(&mut adrs, 18, (j as u32));
        let mut buf = prefix;
        buf.append(adrs);
        buf.append(tmp);
        let mut h = std_hash::sha2_256(buf);
        truncate_n(&mut h);
        tmp = h;
        j = j + 1;
    };
    tmp
}

/// BLAKE2b-256 variant (IOTA's native hash). Same loop, only H differs.
/// Note: `blake2b256` takes `&vector<u8>`, `sha2_256` takes the vector by value.
public fun thash_blake2b(iters: u64): vector<u8> {
    let prefix = filled(PREFIX_LEN, 0x5a);
    let mut adrs = filled(ADRS_LEN, 0x00);
    let mut tmp = filled(N, 0xa5);
    let mut j: u64 = 0;
    while (j < iters) {
        write_u32_be(&mut adrs, 18, (j as u32));
        let mut buf = prefix;
        buf.append(adrs);
        buf.append(tmp);
        let mut h = iota_hash::blake2b256(&buf);
        truncate_n(&mut h);
        tmp = h;
        j = j + 1;
    };
    tmp
}

/// Same loop without the hash call: buffer building + truncation only.
/// The 32-byte "digest" is a slice of `buf` so the data still flows through.
public fun thash_baseline(iters: u64): vector<u8> {
    let prefix = filled(PREFIX_LEN, 0x5a);
    let mut adrs = filled(ADRS_LEN, 0x00);
    let mut tmp = filled(N, 0xa5);
    let mut j: u64 = 0;
    while (j < iters) {
        write_u32_be(&mut adrs, 18, (j as u32));
        let mut buf = prefix;
        buf.append(adrs);
        buf.append(tmp);
        // 102 -> 32 bytes ("fake digest"), then the same 16 pops as the real path.
        let mut k: u64 = 0;
        while (k < 102 - 32) { buf.pop_back(); k = k + 1 };
        truncate_n(&mut buf);
        tmp = buf;
        j = j + 1;
    };
    tmp
}

// ── raw hashing of a fixed-size input (scaling with input length) ──────────

public fun raw_sha2(iters: u64, len: u64): vector<u8> {
    let data = filled(len, 0x3c);
    let mut out = vector[];
    let mut j: u64 = 0;
    while (j < iters) {
        out = std_hash::sha2_256(data); // copy of `data` is part of the cost
        j = j + 1;
    };
    out
}

public fun raw_blake2b(iters: u64, len: u64): vector<u8> {
    let data = filled(len, 0x3c);
    let mut out = vector[];
    let mut j: u64 = 0;
    while (j < iters) {
        let input = data; // keep the copy cost identical to raw_sha2
        out = iota_hash::blake2b256(&input);
        j = j + 1;
    };
    out
}

/// Loop + copy only, no hash: subtract from raw_* to get the native hash cost.
public fun raw_baseline(iters: u64, len: u64): vector<u8> {
    let data = filled(len, 0x3c);
    let mut out = vector[];
    let mut j: u64 = 0;
    while (j < iters) {
        out = data;
        j = j + 1;
    };
    out
}
