/// Gas micro-benchmark for the SLH-DSA verifier hot loop on IOTA Rebased.
///
/// Round 1 question: "Did you try blake instead of sha?" → `thash_sha2` vs `thash_blake2b`.
/// Round 2 question: how much does *bytecode* overhead cost, and how much can
/// FIPS-205-compliant (still SHA-256) optimizations save?
///
/// Every `thash_*` function replays `slh_dsa_sha2_128s::chain` with the shape of
/// a WOTS+ verify: `chains` chains of `STEPS` = 15 steps each. One step is
///     buf := prefix(64) ++ adrs(22) ++ tmp(16)   // 102-byte input
///     tmp := truncate16(H(buf))
/// `chains = 140` → 2,100 thash calls ≈ one SLH-DSA-SHA2-128s verify (~2,099).
///
/// Variants (all SHA-256 ones return byte-identical results, see tests):
///   thash_baseline       loop without hashing (fake 32-byte digest constant)
///   thash_sha2           current verifier pattern
///   thash_sha2_unrolled  + truncation as 16 straight-line pops (no loop counter)
///   thash_sha2_opt       + prefix‖adrs built once per chain; `tree_index` synced per step
///   thash_blake2b        current pattern, BLAKE2b-256
///   thash_blake2b_opt    optimized pattern, BLAKE2b-256
///
/// `raw_*` hash a fixed `len`-byte buffer `iters` times (input-size scaling).
/// Functions return the final digest so results are observable via devInspect.
module iota_pq_hash_bench::hash_bench;

use iota::hash as iota_hash;
use std::hash as std_hash;

const PREFIX_LEN: u64 = 64; // pk_seed(16) || toByte(0, 48)
const ADRS_LEN: u64 = 22;   // compressed ADRS (SHA2 variants)
const N: u64 = 16;          // SLH-DSA-128 security parameter
const STEPS: u64 = 15;      // w - 1: max WOTS+ chain length
/// `tree_index` field (4-byte BE u32) starts at byte 18 inside `adrs_c`.
const TREE_INDEX_OFF: u64 = 18;

/// `chains` argument that mirrors one SLH-DSA-SHA2-128s verify (140 × 15 = 2,100).
const CHAINS_PER_VERIFY: u64 = 140;

const FAKE_DIGEST: vector<u8> =
    x"0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f20";

public fun chains_per_verify(): u64 { CHAINS_PER_VERIFY }

// ── fixtures / helpers ─────────────────────────────────────────────────────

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

/// Current verifier: 32 → 16 bytes with a counted loop.
fun truncate_loop(h: &mut vector<u8>) {
    let mut k: u64 = 0;
    while (k < 32 - N) { h.pop_back(); k = k + 1 };
}

/// Same result, straight-line code: no counter, compare or branch per pop.
fun truncate_unrolled(h: &mut vector<u8>) {
    h.pop_back(); h.pop_back(); h.pop_back(); h.pop_back();
    h.pop_back(); h.pop_back(); h.pop_back(); h.pop_back();
    h.pop_back(); h.pop_back(); h.pop_back(); h.pop_back();
    h.pop_back(); h.pop_back(); h.pop_back(); h.pop_back();
}

// ── current pattern ────────────────────────────────────────────────────────

/// SHA-256, exactly as `slh_dsa_sha2_128s::chain` does it today.
public fun thash_sha2(chains: u64): vector<u8> {
    let prefix = filled(PREFIX_LEN, 0x5a);
    let mut adrs = filled(ADRS_LEN, 0x00);
    let mut tmp = filled(N, 0xa5);
    let mut c: u64 = 0;
    while (c < chains) {
        write_u32_be(&mut adrs, 14, (c as u32)); // chain address
        let mut j: u64 = 0;
        while (j < STEPS) {
            write_u32_be(&mut adrs, 18, (j as u32)); // hash address
            let mut buf = prefix;
            buf.append(adrs);
            buf.append(tmp);
            let mut h = std_hash::sha2_256(buf);
            truncate_loop(&mut h);
            tmp = h;
            j = j + 1;
        };
        c = c + 1;
    };
    tmp
}

/// BLAKE2b-256, same loop. (`blake2b256` takes `&vector<u8>`.)
public fun thash_blake2b(chains: u64): vector<u8> {
    let prefix = filled(PREFIX_LEN, 0x5a);
    let mut adrs = filled(ADRS_LEN, 0x00);
    let mut tmp = filled(N, 0xa5);
    let mut c: u64 = 0;
    while (c < chains) {
        write_u32_be(&mut adrs, 14, (c as u32));
        let mut j: u64 = 0;
        while (j < STEPS) {
            write_u32_be(&mut adrs, 18, (j as u32));
            let mut buf = prefix;
            buf.append(adrs);
            buf.append(tmp);
            let mut h = iota_hash::blake2b256(&buf);
            truncate_loop(&mut h);
            tmp = h;
            j = j + 1;
        };
        c = c + 1;
    };
    tmp
}

/// Same loop as `thash_sha2` with the hash call replaced by a 32-byte constant.
/// `thash_X - thash_baseline` = cost of the native hash call itself.
public fun thash_baseline(chains: u64): vector<u8> {
    let prefix = filled(PREFIX_LEN, 0x5a);
    let mut adrs = filled(ADRS_LEN, 0x00);
    let mut tmp = filled(N, 0xa5);
    let mut c: u64 = 0;
    while (c < chains) {
        write_u32_be(&mut adrs, 14, (c as u32));
        let mut j: u64 = 0;
        while (j < STEPS) {
            write_u32_be(&mut adrs, 18, (j as u32));
            let mut buf = prefix;
            buf.append(adrs);
            buf.append(tmp);
            let _ = buf;
            let mut h = FAKE_DIGEST;
            truncate_loop(&mut h);
            tmp = h;
            j = j + 1;
        };
        c = c + 1;
    };
    tmp
}

// ── optimized patterns (still FIPS 205 / SHA-256) ──────────────────────────

/// Optimization 1: unrolled truncation.
public fun thash_sha2_unrolled(chains: u64): vector<u8> {
    let prefix = filled(PREFIX_LEN, 0x5a);
    let mut adrs = filled(ADRS_LEN, 0x00);
    let mut tmp = filled(N, 0xa5);
    let mut c: u64 = 0;
    while (c < chains) {
        write_u32_be(&mut adrs, 14, (c as u32));
        let mut j: u64 = 0;
        while (j < STEPS) {
            write_u32_be(&mut adrs, 18, (j as u32));
            let mut buf = prefix;
            buf.append(adrs);
            buf.append(tmp);
            let mut h = std_hash::sha2_256(buf);
            truncate_unrolled(&mut h);
            tmp = h;
            j = j + 1;
        };
        c = c + 1;
    };
    tmp
}

/// Optimization 1 + 2: `prefix ‖ adrs` (86 B) is built once per chain; per step
/// only the low byte of the hash address is written (j < 16, upper three
/// bytes stay 0), then the 16-byte chain state is appended. One copy + one
/// append + one byte write per step instead of copy + 2 appends + 4 writes.
public fun thash_sha2_opt(chains: u64): vector<u8> {
    let prefix = filled(PREFIX_LEN, 0x5a);
    let mut adrs = filled(ADRS_LEN, 0x00);
    let mut tmp = filled(N, 0xa5);
    let mut c: u64 = 0;
    while (c < chains) {
        write_u32_be(&mut adrs, 14, (c as u32));
        let mut pa = prefix;
        pa.append(adrs);
        let mut j: u64 = 0;
        while (j < STEPS) {
            write_u32_be(&mut adrs, TREE_INDEX_OFF, (j as u32));
            let mut buf = pa;
            write_u32_be(&mut buf, PREFIX_LEN + TREE_INDEX_OFF, (j as u32));
            buf.append(tmp);
            let mut h = std_hash::sha2_256(buf);
            truncate_unrolled(&mut h);
            tmp = h;
            j = j + 1;
        };
        c = c + 1;
    };
    tmp
}

/// Optimized pattern with BLAKE2b-256 (hash swap on top of the optimizations).
public fun thash_blake2b_opt(chains: u64): vector<u8> {
    let prefix = filled(PREFIX_LEN, 0x5a);
    let mut adrs = filled(ADRS_LEN, 0x00);
    let mut tmp = filled(N, 0xa5);
    let mut c: u64 = 0;
    while (c < chains) {
        write_u32_be(&mut adrs, 14, (c as u32));
        let mut pa = prefix;
        pa.append(adrs);
        let mut j: u64 = 0;
        while (j < STEPS) {
            write_u32_be(&mut adrs, TREE_INDEX_OFF, (j as u32));
            let mut buf = pa;
            write_u32_be(&mut buf, PREFIX_LEN + TREE_INDEX_OFF, (j as u32));
            buf.append(tmp);
            let mut h = iota_hash::blake2b256(&buf);
            truncate_unrolled(&mut h);
            tmp = h;
            j = j + 1;
        };
        c = c + 1;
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
