/// FORS (Forest of Random Subsets) signature verification for SLH-DSA.
///
/// FORS is a few-time signature scheme that signs a message digest by revealing
/// one secret leaf value from each of k independent binary Merkle trees (height a).
/// The message digest provides an a-bit index into each tree.
///
/// ## Reference
/// FIPS 205 Algorithm 17 (fors_pkFromSig)
module fips205::fors {
    use std::hash;
    use fips205::adrs;
    use fips205::thash;
    use fips205::utils;
    use fips205::params::{Self, Params};

    /// Compute the FORS public key from a signature (FIPS 205 Algorithm 17).
    ///
    /// `stream`: signature stream positioned at the FORS signature; all k * (1 + a) * 16
    /// bytes are consumed.
    /// `md`: message digest, its first `ceil(k * a / 8)` bytes are used.
    /// `seed_tree`: `adrs::seed_tree` for layer 0 and tree address `idx_tree`.
    /// `key_pair`: `idx_leaf`.
    ///
    /// Returns the 32-byte digest whose first 16 bytes are the FORS public key.
    public(package) fun fors_pk_from_sig(
        stream: &mut vector<u8>,
        md: &vector<u8>,
        seed_tree: &vector<u8>,
        key_pair: u64,
        p: &Params,
    ): vector<u8> {
        let k = params::k(p);
        let a = params::a(p);
        // Tree indices are pushed as 2 bytes (`utils::push_u32_small`).
        assert!(k << (a as u8) <= 1 << 16);
        let indices = utils::base_2b(md, a, k);

        let prefix = adrs::fors_tree(seed_tree, key_pair);
        // T_k input: the tree roots are appended in tree order.
        let mut roots_input = adrs::fors_roots(seed_tree, key_pair);

        let mut i = 0;
        while (i < k) {
            // Leaf: F(prefix || height 0 || tree index || sk)
            let leaf_index = (i << (a as u8)) | indices[i];
            let mut input = prefix;
            input.push_back(0);
            utils::push_u32_small!(&mut input, leaf_index);
            utils::take16!(&mut input, stream);
            let leaf = hash::sha2_256(input);

            let root = thash::merkle_root(stream, &prefix, leaf, leaf_index, a);
            utils::push16!(&mut roots_input, &root);
            i = i + 1;
        };

        hash::sha2_256(roots_input)
    }
}
