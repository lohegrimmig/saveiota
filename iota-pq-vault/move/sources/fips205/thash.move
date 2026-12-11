/// SHA-256 hashing for SLH-DSA (FIPS 205 Section 11.2): Merkle authentication paths (`H`)
/// and the message digest (`H_msg`). The `F` chains live in `wots.move`, the `T_l`
/// compressions in `wots.move` and `fors.move`.
///
/// All tweakable hash inputs start with `PK.seed || zeros(48) || ADRS_c` (see `adrs.move`).
/// SHA-256 outputs are kept at 32 bytes; consumers only read the first n = 16 bytes, so the
/// truncation to n bytes is skipped except where a value is compared (`ht::ht_verify`).
module fips205::thash {
    use std::hash;
    use fips205::utils;

    /// SHA-256 block size in bytes. The PK.seed is padded to this length.
    const SHA256_BLOCK: u64 = 64;

    /// `PK.seed || zeros(64 - n)`: the first SHA-256 block of every tweakable hash input.
    public(package) fun pad_pk_seed(pk: &vector<u8>, n: u64): vector<u8> {
        let mut padded = vector[];
        utils::append_range(&mut padded, pk, 0, n);
        utils::push_zeros!(&mut padded, SHA256_BLOCK - n);
        padded
    }

    /// Compute a Merkle root from a leaf and its authentication path (the loop of FIPS 205
    /// Algorithms 11 and 17).
    ///
    /// `prefix`: 81-byte `H` input prefix from `adrs::tree` or `adrs::fors_tree`.
    /// `node`: 32-byte leaf digest (consumed).
    /// `index`: tree index of the leaf (< 2^16, see `utils::push_u32_small`).
    /// `height`: number of levels; the `height` authentication nodes are consumed from `stream`.
    ///
    /// Returns the 32-byte digest whose first n bytes are the root.
    public(package) fun merkle_root(
        stream: &mut vector<u8>,
        prefix: &vector<u8>,
        mut node: vector<u8>,
        mut index: u64,
        height: u64,
    ): vector<u8> {
        let top = (height as u8);
        let mut level: u8 = 1;
        while (level <= top) {
            // input = prefix || height || index || left || right
            let mut input = *prefix;
            input.push_back(level);
            let node_is_right = index & 1 == 1;
            index = index >> 1;
            utils::push_u32_small!(&mut input, index);
            if (node_is_right) {
                utils::take16!(&mut input, stream);
                utils::push_digest16_102!(&mut input, &mut node);
            } else {
                utils::push_digest16_86!(&mut input, &mut node);
                utils::take16!(&mut input, stream);
            };
            node = hash::sha2_256(input);
            level = level + 1;
        };
        node
    }

    /// `H_msg(R, PK.seed, PK.root, M)` with MGF1-SHA-256 (FIPS 205 Section 11.2.1), where
    /// `M = msg_prefix || msg`. The prefix lets the "pure" wrapping of Algorithm 20 be
    /// hashed without first copying the message into a wrapped vector.
    ///
    /// `pk`: `PK.seed || PK.root` (2n bytes).
    /// Returns at least `m` bytes; only the first `m` are meaningful.
    public(package) fun h_msg(
        r: &vector<u8>,
        pk: &vector<u8>,
        msg_prefix: &vector<u8>,
        msg: &vector<u8>,
        n: u64,
        m: u64,
    ): vector<u8> {
        // SHA-256(R || PK.seed || PK.root || M)
        let mut input = *r;
        utils::append(&mut input, pk);
        utils::append(&mut input, msg_prefix);
        utils::append(&mut input, msg);
        let inner = hash::sha2_256(input);

        // MGF1-SHA-256(R || PK.seed || inner, m)
        let mut seed = *r;
        utils::append_range(&mut seed, pk, 0, n);
        utils::append(&mut seed, &inner);
        let mut out = vector[];
        let mut counter = 0;
        while (out.length() < m) {
            let mut block_input = seed;
            utils::push_u32!(&mut block_input, counter);
            utils::append(&mut out, &hash::sha2_256(block_input));
            counter = counter + 1;
        };
        out
    }
}
