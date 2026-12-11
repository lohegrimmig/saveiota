/// XMSS (eXtended Merkle Signature Scheme) tree verification for SLH-DSA.
///
/// Each XMSS tree has height h' = h/d, giving 2^(h') leaves. Each leaf is a WOTS+
/// public key. An XMSS signature contains a WOTS+ signature plus a Merkle
/// authentication path of h' sibling hashes.
///
/// ## Reference
/// FIPS 205 Algorithm 11 (xmss_pkFromSig)
module fips205::xmss {
    use fips205::adrs;
    use fips205::thash;
    use fips205::wots;

    /// Compute the XMSS public key (tree root) from a signature (FIPS 205 Algorithm 11).
    ///
    /// `stream`: signature stream positioned at this XMSS signature; its WOTS+ signature and
    /// `hp` authentication nodes ((35 + hp) * 16 bytes) are consumed.
    /// `msg`: the signed value, its first 16 bytes are used.
    /// `seed_tree`: `adrs::seed_tree` of this XMSS tree (layer and tree address).
    /// `idx`: leaf index within the tree (0 .. 2^hp - 1).
    ///
    /// Returns the 32-byte digest whose first 16 bytes are the root.
    public(package) fun xmss_pk_from_sig(
        stream: &mut vector<u8>,
        msg: &vector<u8>,
        seed_tree: &vector<u8>,
        idx: u64,
        hp: u64,
    ): vector<u8> {
        let leaf = wots::wots_pk_from_sig(stream, msg, seed_tree, idx);
        thash::merkle_root(stream, &adrs::tree(seed_tree), leaf, idx, hp)
    }
}
