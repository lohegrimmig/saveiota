/// SLH-DSA signature verification core logic (FIPS 205 Algorithms 20 and 22).
///
/// This module contains the parameter-agnostic verification algorithm. It is called
/// by the parameter-set-specific entry points (`slh_dsa_sha2_128s`, `slh_dsa_sha2_128f`)
/// which supply the correct `Params`.
///
/// Two API variants are provided:
/// - `verify` / `verify_internal`: takes a single contiguous signature vector.
/// - `verify_split` / `verify_internal_split`: takes the signature as two parts
///   (R+FORS and HT), for signatures that exceed the transaction argument size limit
///   (e.g. 128f at 17,088 bytes).
///
/// ## Signature stream
///
/// The signature is consumed strictly in order: R, then per FORS tree the secret value and
/// its authentication path, then per hypertree layer the 35 WOTS+ chain values and the
/// authentication path. It is reversed once up front (`utils::to_stream`) so that each
/// value is moved into its hash input with `pop_back`, which is far cheaper than indexed
/// reads (see `utils.move`). A valid signature consumes the stream exactly.
module fips205::slh_dsa {
    use fips205::adrs;
    use fips205::fors;
    use fips205::ht;
    use fips205::thash;
    use fips205::utils;
    use fips205::params::{Self, Params};

    /// Verify an SLH-DSA signature using the given parameter set (FIPS 205 Algorithm 20).
    ///
    /// This is the "pure" variant: the message is wrapped as
    /// `M' = toByte(0, 1) || toByte(|ctx|, 1) || ctx || M` (FIPS 205 Section 10.2).
    public(package) fun verify(
        msg: &vector<u8>,
        sig: &vector<u8>,
        pk: &vector<u8>,
        ctx: &vector<u8>,
        p: &Params,
    ): bool {
        if (ctx.length() > 255) return false;
        verify_prefixed(&context_prefix(ctx), msg, sig, pk, p)
    }

    /// Internal verification (FIPS 205 Algorithm 22: `slh_verify_internal`).
    ///
    /// Verifies a signature against a pre-processed message (already includes any
    /// context wrapping). This is the raw algorithm used by NIST ACVP test vectors.
    public(package) fun verify_internal(
        msg: &vector<u8>,
        sig: &vector<u8>,
        pk: &vector<u8>,
        p: &Params,
    ): bool {
        verify_prefixed(&vector[], msg, sig, pk, p)
    }

    /// Algorithm 22 for the message `M' = msg_prefix || msg`.
    fun verify_prefixed(
        msg_prefix: &vector<u8>,
        msg: &vector<u8>,
        sig: &vector<u8>,
        pk: &vector<u8>,
        p: &Params,
    ): bool {
        if (sig.length() != params::sig_len(p)) return false;
        if (pk.length() != params::pk_len(p)) return false;

        let mut stream = utils::to_stream(sig);
        let (pk_fors, padded_pk_seed, idx_tree, idx_leaf) = recover_fors_pk(
            msg_prefix, msg, &mut stream, pk, p,
        );
        verify_hypertree(&mut stream, pk_fors, &padded_pk_seed, idx_tree, idx_leaf, pk, p)
    }

    /// Verify with context, split signature variant.
    ///
    /// Takes the signature as two parts split at the natural FORS/HT boundary:
    /// - `sig_r_fors`: R(n) || sig_fors (n + fors_sig_len bytes)
    /// - `sig_ht`: hypertree signature (d * xmss_sig_len bytes)
    public(package) fun verify_split(
        msg: &vector<u8>,
        sig_r_fors: &vector<u8>,
        sig_ht: &vector<u8>,
        pk: &vector<u8>,
        ctx: &vector<u8>,
        p: &Params,
    ): bool {
        if (ctx.length() > 255) return false;
        verify_prefixed_split(&context_prefix(ctx), msg, sig_r_fors, sig_ht, pk, p)
    }

    /// Internal verification, split signature variant.
    ///
    /// `sig_r_fors`: R(n) || sig_fors — must be exactly n + fors_sig_len bytes.
    /// `sig_ht`: hypertree signature — must be exactly d * xmss_sig_len bytes.
    public(package) fun verify_internal_split(
        msg: &vector<u8>,
        sig_r_fors: &vector<u8>,
        sig_ht: &vector<u8>,
        pk: &vector<u8>,
        p: &Params,
    ): bool {
        verify_prefixed_split(&vector[], msg, sig_r_fors, sig_ht, pk, p)
    }

    /// Split-signature Algorithm 22 for the message `M' = msg_prefix || msg`.
    fun verify_prefixed_split(
        msg_prefix: &vector<u8>,
        msg: &vector<u8>,
        sig_r_fors: &vector<u8>,
        sig_ht: &vector<u8>,
        pk: &vector<u8>,
        p: &Params,
    ): bool {
        let r_fors_len = params::n(p) + params::fors_sig_len(p);
        if (sig_r_fors.length() != r_fors_len) return false;
        if (sig_ht.length() != params::sig_len(p) - r_fors_len) return false;
        if (pk.length() != params::pk_len(p)) return false;

        let mut r_fors_stream = utils::to_stream(sig_r_fors);
        let (pk_fors, padded_pk_seed, idx_tree, idx_leaf) = recover_fors_pk(
            msg_prefix, msg, &mut r_fors_stream, pk, p,
        );
        if (!r_fors_stream.is_empty()) return false;

        let mut ht_stream = utils::to_stream(sig_ht);
        verify_hypertree(&mut ht_stream, pk_fors, &padded_pk_seed, idx_tree, idx_leaf, pk, p)
    }

    /// `toByte(0, 1) || toByte(|ctx|, 1) || ctx`: the "pure" prefix of
    /// `M' = toByte(0, 1) || toByte(|ctx|, 1) || ctx || M`. `ctx` must be at most 255 bytes.
    fun context_prefix(ctx: &vector<u8>): vector<u8> {
        let mut prefix = vector[0u8, (ctx.length() as u8)];
        utils::append(&mut prefix, ctx);
        prefix
    }

    /// FIPS 205 Algorithm 22, up to and including `fors_pkFromSig`, for the message
    /// `M' = msg_prefix || msg`.
    ///
    /// Consumes R and SIG_FORS from `stream`. Returns
    /// `(pk_fors, padded_pk_seed, idx_tree, idx_leaf)`.
    fun recover_fors_pk(
        msg_prefix: &vector<u8>,
        msg: &vector<u8>,
        stream: &mut vector<u8>,
        pk: &vector<u8>,
        p: &Params,
    ): (vector<u8>, vector<u8>, u64, u64) {
        let n = params::n(p);

        let mut r = vector[];
        utils::take16!(&mut r, stream);

        // digest = md || idx_tree bytes || idx_leaf bytes
        let digest = thash::h_msg(&r, pk, msg_prefix, msg, n, params::m(p));
        let md_len = params::md_len(p);
        let idx_tree_len = params::idx_tree_len(p);
        let idx_tree_mask = (1u64 << (params::idx_tree_bits(p) as u8)) - 1;
        let idx_tree = utils::to_int(&digest, md_len, idx_tree_len) & idx_tree_mask;
        let idx_leaf_mask = (1u64 << (params::idx_leaf_bits(p) as u8)) - 1;
        let idx_leaf = utils::to_int(&digest, md_len + idx_tree_len, params::idx_leaf_len(p))
            & idx_leaf_mask;

        // Precomputed once for the whole verification.
        let padded_pk_seed = thash::pad_pk_seed(pk, n);

        // FORS: layer 0, tree address idx_tree, key pair idx_leaf. base_2b reads only the
        // first md_len bytes of the digest.
        let seed_tree = adrs::seed_tree(&padded_pk_seed, 0, idx_tree);
        let pk_fors = fors::fors_pk_from_sig(stream, &digest, &seed_tree, idx_leaf, p);

        (pk_fors, padded_pk_seed, idx_tree, idx_leaf)
    }

    /// FIPS 205 Algorithm 22, `ht_verify`. Consumes SIG_HT from `stream`, which must be
    /// exhausted afterwards.
    fun verify_hypertree(
        stream: &mut vector<u8>,
        pk_fors: vector<u8>,
        padded_pk_seed: &vector<u8>,
        idx_tree: u64,
        idx_leaf: u64,
        pk: &vector<u8>,
        p: &Params,
    ): bool {
        let n = params::n(p);
        let mut pk_root = vector[];
        utils::append_range(&mut pk_root, pk, n, 2 * n);
        ht::ht_verify(stream, pk_fors, padded_pk_seed, idx_tree, idx_leaf, &pk_root, p)
            && stream.is_empty()
    }
}
