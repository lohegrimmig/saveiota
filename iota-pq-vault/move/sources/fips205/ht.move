/// Hypertree signature verification for SLH-DSA.
///
/// The hypertree is a tower of d XMSS trees stacked vertically. It certifies the
/// FORS public key by chaining tree roots upward until the final root matches PK.root.
///
/// ## Reference
/// FIPS 205 Algorithm 13 (ht_verify)
module fips205::ht {
    use fips205::adrs;
    use fips205::xmss;
    use fips205::params::{Self, Params};

    /// Verify a hypertree signature (FIPS 205 Algorithm 13).
    ///
    /// `stream`: signature stream positioned at the hypertree signature; all
    /// d * xmss_sig_len bytes are consumed.
    /// `msg`: the signed value (FORS public key), its first n bytes are used.
    /// `padded_pk_seed`: `thash::pad_pk_seed` of PK.seed.
    /// `idx_tree`: tree index from the message digest (h - hp bits).
    /// `idx_leaf`: leaf index from the message digest (hp bits).
    /// `pk_root`: n bytes (expected root).
    ///
    /// Returns true iff the computed root matches pk_root.
    public(package) fun ht_verify(
        stream: &mut vector<u8>,
        msg: vector<u8>,
        padded_pk_seed: &vector<u8>,
        idx_tree: u64,
        idx_leaf: u64,
        pk_root: &vector<u8>,
        p: &Params,
    ): bool {
        let d = params::d(p);
        let hp = params::hp(p);
        let leaf_mask = (1u64 << (hp as u8)) - 1;

        let mut node = msg;
        let mut tree = idx_tree;
        let mut leaf = idx_leaf;
        let mut layer = 0;
        while (layer < d) {
            let seed_tree = adrs::seed_tree(padded_pk_seed, (layer as u8), tree);
            node = xmss::xmss_pk_from_sig(stream, &node, &seed_tree, leaf, hp);
            leaf = tree & leaf_mask;
            tree = tree >> (hp as u8);
            layer = layer + 1;
        };

        // Truncate the final digest to n bytes; it must equal PK.root.
        let mut to_pop = node.length() - params::n(p);
        while (to_pop > 0) {
            node.pop_back();
            to_pop = to_pop - 1;
        };
        &node == pk_root
    }
}
