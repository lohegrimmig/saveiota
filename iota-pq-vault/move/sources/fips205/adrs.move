/// Hash-input prefixes with the compressed ADRS (FIPS 205 Sections 4.2 and 11.2).
///
/// Every SHA-256 tweakable hash input has the form
///
/// ```
/// Offset  Size  Field
///  0      64    PK.seed || zeros(48)        (one SHA-256 block)
/// 64       1    layer address               (ADRS[3])
/// 65       8    tree address                (ADRS[8..16], big-endian)
/// 73       1    type                        (ADRS[19])
/// 74       4    key pair address            (ADRS[20..24])
/// 78       4    chain address / tree height (ADRS[24..28])
/// 82       4    hash address / tree index   (ADRS[28..32])
/// 86      ...   message: n, 2n, len*n or k*n bytes
/// ```
///
/// Instead of maintaining a 32-byte ADRS and compressing it for every hash call, this module
/// builds the constant leading part of the input once. The hot loops then append only the
/// fields that change (chain/hash address, tree height/index) and the message.
module fips205::adrs {
    use fips205::utils;

    // --- Address types (FIPS 205 Section 4.2) ---
    const WOTS_HASH: u8 = 0;
    const WOTS_PK: u8 = 1;
    const TREE: u8 = 2;
    const FORS_TREE: u8 = 3;
    const FORS_ROOTS: u8 = 4;

    /// `PK.seed || zeros(48) || layer || tree`: the 73-byte prefix shared by every hash in
    /// one XMSS tree (or the FORS instance).
    public(package) fun seed_tree(padded_pk_seed: &vector<u8>, layer: u8, tree: u64): vector<u8> {
        let mut v = *padded_pk_seed;
        v.push_back(layer);
        utils::push_u64!(&mut v, tree);
        v
    }

    /// WOTS+ chain hash prefix up to the key pair address (78 bytes). `wots::chain` appends
    /// the chain and hash addresses.
    public(package) fun wots_hash(seed_tree: &vector<u8>, key_pair: u64): vector<u8> {
        with_type(seed_tree, WOTS_HASH, key_pair)
    }

    /// `T_len` (WOTS+ public key compression) input prefix with chain and hash address zero
    /// (86 bytes). The chain endpoints are appended to it.
    public(package) fun wots_pk(seed_tree: &vector<u8>, key_pair: u64): vector<u8> {
        let mut v = with_type(seed_tree, WOTS_PK, key_pair);
        utils::push_zeros4!(&mut v);
        utils::push_zeros4!(&mut v);
        v
    }

    /// XMSS node hash prefix: key pair zero, plus the upper 3 bytes of the tree height
    /// (81 bytes). `thash::merkle_root` appends the height's low byte and the tree index.
    public(package) fun tree(seed_tree: &vector<u8>): vector<u8> {
        let mut v = with_type(seed_tree, TREE, 0);
        utils::push_zeros3!(&mut v);
        v
    }

    /// FORS leaf / node hash prefix, plus the upper 3 bytes of the tree height (81 bytes).
    public(package) fun fors_tree(seed_tree: &vector<u8>, key_pair: u64): vector<u8> {
        let mut v = with_type(seed_tree, FORS_TREE, key_pair);
        utils::push_zeros3!(&mut v);
        v
    }

    /// `T_k` (FORS public key compression) input prefix with tree height and index zero
    /// (86 bytes). The tree roots are appended to it.
    public(package) fun fors_roots(seed_tree: &vector<u8>, key_pair: u64): vector<u8> {
        let mut v = with_type(seed_tree, FORS_ROOTS, key_pair);
        utils::push_zeros4!(&mut v);
        utils::push_zeros4!(&mut v);
        v
    }

    fun with_type(seed_tree: &vector<u8>, adrs_type: u8, key_pair: u64): vector<u8> {
        let mut v = *seed_tree;
        v.push_back(adrs_type);
        utils::push_u32!(&mut v, key_pair);
        v
    }
}
