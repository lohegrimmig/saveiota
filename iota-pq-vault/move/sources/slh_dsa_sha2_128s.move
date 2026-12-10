// EXPERIMENTAL PROOF-OF-CONCEPT - NOT CRYPTOGRAPHICALLY AUDITED.
// FOR IOTA TESTNET AND RESEARCH USE ONLY.

/// FIPS-205 SLH-DSA-SHA2-128s — byte-exact verify, on-chain.
///
/// Cross-checked against @noble/post-quantum's audited `slh_dsa_sha2_128s` via
/// `packages/pqc/src/slh-dsa-128s-ref.ts`: this module produces the identical
/// SHA-256 call sequence (Hmsg + every tweakable-hash call across WOTS+, FORS,
/// XMSS, Hypertree) and arrives at the same 16-byte XMSS root for any sig that
/// noble accepts.
///
/// Parameters (FIPS-205 §10.1, row "128s"):
///   n        = 16          (hash bytes, SHA-256 truncated to 16)
///   lg_w     = 4, w = 16   (Winternitz)
///   len_1    = 32, len_2 = 3, len = 35
///   h        = 63          (total Merkle height)
///   d        = 7           (XMSS layers; h' = h/d = 9)
///   h_prime  = 9
///   a        = 12          (FORS leaf depth)
///   k        = 14          (FORS trees)
///   m_bytes  = 30          (Hmsg output)
///   pk_bytes = 32, sig_bytes = 7856
///
/// Tweakable hashes (FIPS-205 §11.2.1 "simple" variant):
///   F = H = T_l = sha256(pk_seed || toByte(0, 48) || adrs_c || msg)[0..n]
///   H_msg = MGF1-SHA-256(R || pk_seed || sha256(R || pk_full || M), m_bytes)
///
/// Gas layout (see docs/GAS_BENCHMARK.md, hash_bench rounds 1–2): the native
/// SHA-256 is ~2 % of the cost; the rest is Move bytecode, and per-instruction
/// price rises with transaction size. This implementation therefore:
///   * keeps ADRS_c embedded in a single 86-byte `pa = pk_seed || 0^48 || ADRS_c`
///     buffer, so each thash is one copy + one append (no separate ADRS append);
///   * writes only the low byte of the hash address inside WOTS+ chains
///     (chain positions are < w = 16, the upper three bytes stay zero);
///   * never copies signature slices: every function reads `sig` at an offset,
///     16-byte pieces are taken with a loop-free `take16`;
///   * truncates SHA-256 output with 16 straight-line pops.
/// The output is byte-identical to the previous implementation, enforced by the
/// differential tests in tests/slh_dsa_differential_tests.move.
module iota_pq_vault::slh_dsa_sha2_128s;

use std::hash;

// ── parameters ─────────────────────────────────────────────────────────────
const N: u64 = 16;
const LG_W: u64 = 4;
const W: u64 = 16;
const LEN_1: u64 = 32;
const LEN_2: u64 = 3;
const LEN: u64 = 35; // LEN_1 + LEN_2
const H_PRIME: u64 = 9;
const D: u64 = 7;
const A: u64 = 12;
const K: u64 = 14;
const M_BYTES: u64 = 30;
const PK_BYTES: u64 = 32;
const SIG_BYTES: u64 = 7856;

// ── signature layout: R (16) || FORS (k*(1+a)*n = 2912) || HT (d*(len+h')*n = 4928)
const FORS_SIG_OFF: u64 = 16;
const HT_SIG_OFF: u64 = 2928;     // 16 + 2912
const XMSS_SIG_BYTES: u64 = 704;  // (LEN + H_PRIME) * N

// ── ADRS type bytes (FIPS-205 §4.2.2)
const ADRS_WOTS_HASH: u8 = 0;
const ADRS_WOTS_PK:   u8 = 1;
const ADRS_TREE:      u8 = 2;
const ADRS_FORS_TREE: u8 = 3;
const ADRS_FORS_ROOTS: u8 = 4;

// ── field offsets of the compressed ADRS_c (FIPS-205 §11.2.1) inside `pa`
//    pa = pk_seed (16) || toByte(0, 48) || ADRS_c (22)  → 86 bytes
const OFF_LAYER: u64 = 64;     // 1 byte
const OFF_TREE: u64 = 65;      // 8 bytes
const OFF_TYPE: u64 = 73;      // 1 byte
const OFF_KEYPAIR: u64 = 74;   // 4 bytes
const OFF_HEIGHT: u64 = 78;    // 4 bytes: chain address / tree height
const OFF_INDEX: u64 = 82;     // 4 bytes: hash address / tree index
const OFF_INDEX_LOW: u64 = 85; // low byte of OFF_INDEX

/// toByte(0, 48) || ADRS_c(all zero): appended to pk_seed to form `pa`.
const ZEROS_70: vector<u8> = x"00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000";

// ── errors ─────────────────────────────────────────────────────────────────
const EBadPkLength: u64 = 1;

// ── byte helpers ───────────────────────────────────────────────────────────
/// src[off .. off+16) as a new vector, without a loop.
fun take16(src: &vector<u8>, off: u64): vector<u8> {
    vector[
        *src.borrow(off),      *src.borrow(off + 1),  *src.borrow(off + 2),  *src.borrow(off + 3),
        *src.borrow(off + 4),  *src.borrow(off + 5),  *src.borrow(off + 6),  *src.borrow(off + 7),
        *src.borrow(off + 8),  *src.borrow(off + 9),  *src.borrow(off + 10), *src.borrow(off + 11),
        *src.borrow(off + 12), *src.borrow(off + 13), *src.borrow(off + 14), *src.borrow(off + 15),
    ]
}

/// Truncate a 32-byte SHA-256 digest to N = 16 bytes (straight-line pops).
fun truncate16(h: &mut vector<u8>) {
    h.pop_back(); h.pop_back(); h.pop_back(); h.pop_back();
    h.pop_back(); h.pop_back(); h.pop_back(); h.pop_back();
    h.pop_back(); h.pop_back(); h.pop_back(); h.pop_back();
    h.pop_back(); h.pop_back(); h.pop_back(); h.pop_back();
}

fun slice(src: &vector<u8>, start: u64, len: u64): vector<u8> {
    let mut out = vector[];
    let mut i = 0;
    while (i < len) { out.push_back(*src.borrow(start + i)); i = i + 1 };
    out
}

// ── BE writers ──────────────────────────────────────────────────────────────
fun write_u32_be(buf: &mut vector<u8>, off: u64, v: u32) {
    *buf.borrow_mut(off + 0) = ((v >> 24) & 0xff) as u8;
    *buf.borrow_mut(off + 1) = ((v >> 16) & 0xff) as u8;
    *buf.borrow_mut(off + 2) = ((v >> 8) & 0xff) as u8;
    *buf.borrow_mut(off + 3) = (v & 0xff) as u8;
}

fun write_u64_be(buf: &mut vector<u8>, off: u64, v: u64) {
    let mut n = v;
    let mut i: u64 = 8;
    while (i > 0) {
        i = i - 1;
        *buf.borrow_mut(off + i) = (n & 0xff) as u8;
        n = n >> 8;
    }
}

// ── tweakable hash F = H = T_l (FIPS-205 §11.2.1 "simple" for SHA2) ────────
/// pk_seed || toByte(0, 48) || ADRS_c with every ADRS field zero (86 bytes).
fun pa_new(pk_seed: &vector<u8>): vector<u8> {
    let mut out = *pk_seed;
    out.append(ZEROS_70);
    out
}

/// thash(pa, m) = SHA-256(pk_seed || toByte(0,48) || ADRS_c || m)[0..N]
fun thash(pa: &vector<u8>, m: vector<u8>): vector<u8> {
    let mut buf = *pa;
    buf.append(m);
    let mut h = hash::sha2_256(buf);
    truncate16(&mut h);
    h
}

/// H(pa, left || right) for Merkle nodes.
fun thash2(pa: &vector<u8>, left: vector<u8>, right: vector<u8>): vector<u8> {
    let mut buf = *pa;
    buf.append(left);
    buf.append(right);
    let mut h = hash::sha2_256(buf);
    truncate16(&mut h);
    h
}

// ── MGF1-SHA-256 (PKCS#1 §B.2.1) ───────────────────────────────────────────
fun mgf1_sha256(seed: &vector<u8>, out_len: u64): vector<u8> {
    let mut out = vector[];
    let mut counter: u32 = 0;
    while (out.length() < out_len) {
        let mut ctr = vector[0u8, 0u8, 0u8, 0u8];
        write_u32_be(&mut ctr, 0, counter);
        let mut block_in = *seed;
        block_in.append(ctr);
        out.append(hash::sha2_256(block_in));
        counter = counter + 1;
    };
    while (out.length() > out_len) { out.pop_back(); };
    out
}

/// H_msg(R, PK.seed, PK.root, M) → 30 bytes (FIPS-205 §11.2.2 for n=16).
///   inner = SHA-256(R || PK.seed || PK.root || M)
///   seed  = R || PK.seed || inner
///   out   = MGF1-SHA-256(seed, 30)
fun hmsg(r: &vector<u8>, pk_seed: &vector<u8>, pk_root: &vector<u8>, m: &vector<u8>): vector<u8> {
    let mut inner_in = *r;
    inner_in.append(*pk_seed);
    inner_in.append(*pk_root);
    inner_in.append(*m);
    let inner = hash::sha2_256(inner_in);
    let mut seed = *r;
    seed.append(*pk_seed);
    seed.append(inner);
    mgf1_sha256(&seed, M_BYTES)
}

// ── base-w / WOTS+ checksum (FIPS-205 §5) ──────────────────────────────────
/// Decode `msg` into `outlen` base-(2^LG_W) = 16 digits, BE within each byte.
fun base_w(msg: &vector<u8>, outlen: u64): vector<u32> {
    let mut out = vector[];
    let mut in_idx: u64 = 0;
    let mut bits: u64 = 0;
    let mut total: u32 = 0;
    let mut i: u64 = 0;
    while (i < outlen) {
        if (bits == 0) {
            total = (*msg.borrow(in_idx) as u32);
            in_idx = in_idx + 1;
            bits = 8;
        };
        bits = bits - LG_W;
        out.push_back((total >> (bits as u8)) & ((W as u32) - 1));
        i = i + 1;
    };
    out
}

fun wots_checksum(digits: &vector<u32>): vector<u32> {
    let mut csum: u64 = 0;
    let mut i: u64 = 0;
    while (i < LEN_1) {
        csum = csum + ((W as u64) - 1 - (*digits.borrow(i) as u64));
        i = i + 1;
    };
    // align: csum << ((8 - ((LEN_2 * LG_W) % 8)) % 8); for LEN_2=3, LG_W=4 → 4
    let shift: u8 = (((8 - ((LEN_2 * LG_W) % 8)) % 8) as u8);
    csum = csum << shift;
    let len_bytes: u64 = (LEN_2 * LG_W + 7) / 8; // ceil(12/8)=2
    let mut csum_bytes = vector[];
    let mut k: u64 = 0;
    while (k < len_bytes) { csum_bytes.push_back(0u8); k = k + 1 };
    let mut j: u64 = len_bytes;
    while (j > 0) {
        j = j - 1;
        *csum_bytes.borrow_mut(j) = (csum & 0xff) as u8;
        csum = csum >> 8;
    };
    base_w(&csum_bytes, LEN_2)
}

fun msg_to_chain_digits(msg_n: &vector<u8>): vector<u32> {
    let mut digits = base_w(msg_n, LEN_1);
    let csum_digits = wots_checksum(&digits);
    let mut i: u64 = 0;
    while (i < LEN_2) {
        digits.push_back(*csum_digits.borrow(i));
        i = i + 1;
    };
    digits
}

// ── WOTS+ chain (FIPS-205 §5.1) ────────────────────────────────────────────
/// Hottest loop of the verifier (~1,800 of ~2,100 thash calls).
/// Precondition: `pa` has type WOTS_HASH, the chain address set, and the hash
/// address (OFF_INDEX..+4) zero. Chain positions j < W = 16, so only the low
/// byte of the hash address changes. The chain start is read from `sig` at `off`.
fun chain(sig: &vector<u8>, off: u64, i_start: u64, steps: u64, pa: &mut vector<u8>): vector<u8> {
    let mut tmp = take16(sig, off);
    let mut j = i_start;
    let end = i_start + steps;
    while (j < end) {
        *pa.borrow_mut(OFF_INDEX_LOW) = (j as u8);
        let mut buf = *pa;
        buf.append(tmp);
        let mut h = hash::sha2_256(buf);
        truncate16(&mut h);
        tmp = h;
        j = j + 1;
    };
    tmp
}

// ── WOTS+ pk from sig (FIPS-205 §5.4) ──────────────────────────────────────
/// `pa` has layer/tree/keypair set. WOTS sig is read from `sig` at `off`.
fun wots_pk_from_sig(sig: &vector<u8>, off: u64, msg_n: &vector<u8>, pa: &vector<u8>): vector<u8> {
    let digits = msg_to_chain_digits(msg_n);
    let mut p = *pa;
    *p.borrow_mut(OFF_TYPE) = ADRS_WOTS_HASH;
    write_u32_be(&mut p, OFF_INDEX, 0);
    let mut tops = vector[]; // LEN * N bytes
    let mut i: u64 = 0;
    while (i < LEN) {
        write_u32_be(&mut p, OFF_HEIGHT, (i as u32)); // chain address
        let d = (*digits.borrow(i)) as u64;
        tops.append(chain(sig, off + i * N, d, W - 1 - d, &mut p));
        i = i + 1;
    };
    // Compress LEN chain-tops via T_len with WOTS_PK ADRS.
    *p.borrow_mut(OFF_TYPE) = ADRS_WOTS_PK;
    write_u32_be(&mut p, OFF_HEIGHT, 0);
    write_u32_be(&mut p, OFF_INDEX, 0);
    thash(&p, tops)
}

// ── XMSS pk from sig (FIPS-205 §6.4) ───────────────────────────────────────
/// `pa` has layer/tree set, all other ADRS fields zero. XMSS sig at `sig[off..]`.
fun xmss_pk_from_sig(
    idx: u32,
    sig: &vector<u8>,
    off: u64,
    msg_n: &vector<u8>,
    pa: &mut vector<u8>,
): vector<u8> {
    *pa.borrow_mut(OFF_TYPE) = ADRS_WOTS_HASH;
    write_u32_be(pa, OFF_KEYPAIR, idx);
    let mut node = wots_pk_from_sig(sig, off, msg_n, pa);

    // TREE address: keypair word is padding (zero) per FIPS-205 §4.2.2.
    *pa.borrow_mut(OFF_TYPE) = ADRS_TREE;
    write_u32_be(pa, OFF_KEYPAIR, 0);
    let auth_off = off + LEN * N;
    let mut cur_idx = idx;
    let mut i: u64 = 0;
    while (i < H_PRIME) {
        write_u32_be(pa, OFF_HEIGHT, (i as u32) + 1);
        write_u32_be(pa, OFF_INDEX, cur_idx >> 1);
        let sibling = take16(sig, auth_off + i * N);
        node = if (((idx >> (i as u8)) & 1) == 0) {
            thash2(pa, node, sibling)
        } else {
            thash2(pa, sibling, node)
        };
        cur_idx = cur_idx >> 1;
        i = i + 1;
    };
    node
}

// ── Hypertree root from sig (FIPS-205 §7.2) ────────────────────────────────
fun ht_root_from_sig(
    sig: &vector<u8>,
    msg_n: vector<u8>,
    tree_idx0: u64,
    leaf_idx0: u32,
    zero_pa: &vector<u8>,
): vector<u8> {
    let mut node = msg_n;
    let mut cur_tree = tree_idx0;
    let mut cur_leaf = leaf_idx0;
    let mut j: u64 = 0;
    while (j < D) {
        let mut a = *zero_pa;
        *a.borrow_mut(OFF_LAYER) = (j as u8);
        write_u64_be(&mut a, OFF_TREE, cur_tree);
        node = xmss_pk_from_sig(cur_leaf, sig, HT_SIG_OFF + j * XMSS_SIG_BYTES, &node, &mut a);
        // promote
        let leaf_mask: u64 = (1u64 << (H_PRIME as u8)) - 1;
        cur_leaf = (cur_tree & leaf_mask) as u32;
        cur_tree = cur_tree >> (H_PRIME as u8);
        j = j + 1;
    };
    node
}

// ── FORS pk from sig (FIPS-205 §8.4) ───────────────────────────────────────
/// Extract k indices, each `a` bits wide, BE within md.
fun extract_fors_indices(md: &vector<u8>): vector<u32> {
    let mut out = vector[];
    let mut bit_off: u64 = 0;
    let mut i: u64 = 0;
    while (i < K) {
        let mut v: u32 = 0;
        let mut b: u64 = 0;
        while (b < A) {
            let bit_idx = bit_off + b;
            let byte = *md.borrow(bit_idx >> 3);
            let bit = ((byte >> (7 - ((bit_idx & 7) as u8))) & 1) as u32;
            v = (v << 1) | bit;
            b = b + 1;
        };
        out.push_back(v);
        bit_off = bit_off + A;
        i = i + 1;
    };
    out
}

/// `pa` has layer=0, tree=tree_idx, type=FORS_TREE, keypair=leaf_idx.
/// FORS sig is read from `sig` at FORS_SIG_OFF.
fun fors_pk_from_sig(sig: &vector<u8>, md: &vector<u8>, mut pa: vector<u8>): vector<u8> {
    let chunk_bytes = (1 + A) * N; // 13 * 16 = 208 per tree
    let indices = extract_fors_indices(md);
    let mut roots = vector[]; // K * N bytes

    let mut i: u64 = 0;
    while (i < K) {
        let off = FORS_SIG_OFF + i * chunk_bytes;
        let idx = *indices.borrow(i);

        // Leaf = F(pa, sk) with height=0, index = i*2^a + idx.
        write_u32_be(&mut pa, OFF_HEIGHT, 0);
        write_u32_be(&mut pa, OFF_INDEX, ((i as u32) << (A as u8)) + idx);
        let mut node = thash(&pa, take16(sig, off));

        let auth_off = off + N;
        let mut cur = idx;
        let mut j: u64 = 0;
        while (j < A) {
            write_u32_be(&mut pa, OFF_HEIGHT, (j as u32) + 1);
            let nodes_at_height: u32 = 1u32 << (((A - j - 1) as u8));
            write_u32_be(&mut pa, OFF_INDEX, (i as u32) * nodes_at_height + (cur >> 1));
            let sibling = take16(sig, auth_off + j * N);
            node = if ((cur & 1) == 0) {
                thash2(&pa, node, sibling)
            } else {
                thash2(&pa, sibling, node)
            };
            cur = cur >> 1;
            j = j + 1;
        };
        roots.append(node);
        i = i + 1;
    };

    // Compress K roots via T_K with FORS_ROOTS ADRS (layer/tree/keypair kept).
    *pa.borrow_mut(OFF_TYPE) = ADRS_FORS_ROOTS;
    write_u32_be(&mut pa, OFF_HEIGHT, 0);
    write_u32_be(&mut pa, OFF_INDEX, 0);
    thash(&pa, roots)
}

// ── digest splitting (FIPS-205 §10.2) ──────────────────────────────────────
fun split_digest(digest: &vector<u8>): (vector<u8>, u64, u32) {
    let md_bytes: u64 = (K * A + 7) / 8;             // 21
    let tree_bits: u64 = (H_PRIME * D) - H_PRIME;   // 54 = 63 - 9
    let tree_bytes: u64 = (tree_bits + 7) / 8;       // 7
    let leaf_bytes: u64 = (H_PRIME + 7) / 8;         // 2

    let md = slice(digest, 0, md_bytes);

    let mut tree_idx: u64 = 0;
    let mut i: u64 = 0;
    while (i < tree_bytes) {
        tree_idx = (tree_idx << 8) | (*digest.borrow(md_bytes + i) as u64);
        i = i + 1;
    };
    let tree_mask: u64 = (1u64 << (tree_bits as u8)) - 1;
    tree_idx = tree_idx & tree_mask;

    let mut leaf_idx: u32 = 0;
    let mut p: u64 = 0;
    while (p < leaf_bytes) {
        leaf_idx = (leaf_idx << 8) | (*digest.borrow(md_bytes + tree_bytes + p) as u32);
        p = p + 1;
    };
    let leaf_mask: u32 = (1u32 << (H_PRIME as u8)) - 1;
    leaf_idx = leaf_idx & leaf_mask;

    (md, tree_idx, leaf_idx)
}

// ── top-level verify (FIPS-205 §10.3) ──────────────────────────────────────
/// FORS root and hypertree root. Requires pk.length() == 32, sig.length() == 7856.
fun roots(pk: &vector<u8>, msg: &vector<u8>, sig: &vector<u8>, ctx: &vector<u8>): (vector<u8>, vector<u8>) {
    let pk_seed = take16(pk, 0);
    let pk_root = take16(pk, N);

    // FIPS-205 §10.2.2: M' = [0x00, ctx.length] || ctx || M
    let mut wrapped = vector[0u8, (ctx.length() as u8)];
    wrapped.append(*ctx);
    wrapped.append(*msg);

    let r = take16(sig, 0);
    let digest = hmsg(&r, &pk_seed, &pk_root, &wrapped);
    let (md, tree_idx, leaf_idx) = split_digest(&digest);

    let zero_pa = pa_new(&pk_seed);
    let mut fors_pa = zero_pa;
    write_u64_be(&mut fors_pa, OFF_TREE, tree_idx);
    *fors_pa.borrow_mut(OFF_TYPE) = ADRS_FORS_TREE;
    write_u32_be(&mut fors_pa, OFF_KEYPAIR, leaf_idx);

    let fors_root = fors_pk_from_sig(sig, &md, fors_pa);
    let ht_root = ht_root_from_sig(sig, fors_root, tree_idx, leaf_idx, &zero_pa);
    (fors_root, ht_root)
}

/// Verify with empty context (FIPS-205 §10.2.2 wraps: M' = [0x00, 0x00] || M).
public fun verify(pk: &vector<u8>, msg: &vector<u8>, sig: &vector<u8>): bool {
    verify_with_context(pk, msg, sig, &vector[])
}

/// Verify with explicit context (length must be ≤ 255).
public fun verify_with_context(
    pk: &vector<u8>,
    msg: &vector<u8>,
    sig: &vector<u8>,
    ctx: &vector<u8>,
): bool {
    assert!(pk.length() == PK_BYTES, EBadPkLength);
    if (sig.length() != SIG_BYTES) return false;
    if (ctx.length() > 255) return false;
    let (_, ht_root) = roots(pk, msg, sig, ctx);
    ht_root == take16(pk, N)
}

// ── public parameter accessors ─────────────────────────────────────────────
public fun n(): u64 { N }
public fun pk_byte_len(): u64 { PK_BYTES }
public fun signature_byte_len(): u64 { SIG_BYTES }

// ── test-only re-exports ────────────────────────────────────────────────────
#[test_only] public fun test_split_digest(digest: &vector<u8>): (vector<u8>, u64, u32) { split_digest(digest) }
#[test_only] public fun test_hmsg(r: &vector<u8>, ps: &vector<u8>, pr: &vector<u8>, m: &vector<u8>): vector<u8> { hmsg(r, ps, pr, m) }
#[test_only] public fun test_thash(ps: &vector<u8>, a: &vector<u8>, m: &vector<u8>): vector<u8> {
    let mut pa = *ps;
    let mut i: u64 = 0;
    while (i < 48) { pa.push_back(0u8); i = i + 1 };
    pa.append(*a);
    thash(&pa, *m)
}
/// FORS root and hypertree root with empty context (differential tests).
#[test_only] public fun test_roots(pk: &vector<u8>, msg: &vector<u8>, sig: &vector<u8>): (vector<u8>, vector<u8>) {
    roots(pk, msg, sig, &vector[])
}
