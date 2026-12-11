/// WOTS+ (Winternitz One-Time Signature) public key recovery for SLH-DSA.
///
/// WOTS+ signs an n-byte message by encoding it as base-w digits, where each digit selects
/// a position within a hash chain. Verification completes each chain from the signature
/// value to the chain end, then compresses all chain ends into the public key.
///
/// Specialized for w = 16 (lg_w = 4, len1 = 32, len2 = 3, len = 35), which holds for every
/// FIPS 205 parameter set, and n = 16.
///
/// The chain steps are ~85% of all hashes in a verification. Per step, the input is built
/// from an 85-byte prefix copy, one pushed hash-address byte and the 16 bytes of the
/// previous digest, moved with pops/pushes and 8 swaps at constant positions
/// (`utils::push_digest16_86`). See `utils.move` for why this is the cheapest form.
///
/// ## References
/// - FIPS 205 Algorithm 5 (chain)
/// - FIPS 205 Algorithm 8 (wots_pkFromSig)
module fips205::wots {
    use std::hash;
    use fips205::adrs;
    use fips205::utils;

    /// w - 1: the last position of a chain.
    const W_MINUS_1: u8 = 15;
    /// w - 2: the last hash address of a chain.
    const W_MINUS_2: u8 = 14;
    /// Position of the chain address' low byte in the chain hash input.
    const CHAIN_ADDRESS_POS: u64 = 81;

    /// Compute the WOTS+ public key from a signature (FIPS 205 Algorithm 8).
    ///
    /// `stream`: signature stream positioned at this WOTS+ signature; its 35 chain values
    /// (35 * 16 bytes) are consumed.
    /// `msg`: the signed value, its first 16 bytes are used.
    /// `seed_tree`: `adrs::seed_tree` of this XMSS tree.
    /// `key_pair`: WOTS+ key pair address (leaf index within the XMSS tree).
    ///
    /// Returns the 32-byte digest whose first 16 bytes are the public key.
    public(package) fun wots_pk_from_sig(
        stream: &mut vector<u8>,
        msg: &vector<u8>,
        seed_tree: &vector<u8>,
        key_pair: u64,
    ): vector<u8> {
        // Chain hash prefix (85 bytes): ADRS up to the key pair, the chain address (its low
        // byte is set per chain) and the upper 3 bytes of the hash address. The hash address
        // fits in its low byte (w <= 256), which each step appends.
        let mut prefix = adrs::wots_hash(seed_tree, key_pair);
        utils::push_zeros4!(&mut prefix);
        utils::push_zeros3!(&mut prefix);
        // T_len input: the chain ends are appended in chain order, each byte-reversed, and
        // put back in order by `reverse_chain_ends` at the end.
        let mut pk_input = adrs::wots_pk(seed_tree, key_pair);

        // Message chains: two base-16 digits per message byte, most significant first.
        // The checksum is accumulated on the way: csum = sum(15 - digit).
        let mut csum: u64 = 0;
        let mut i = 0;
        while (i < 16) {
            let b = msg[i];
            let hi = b >> 4;
            let lo = b & 0x0F;
            csum = csum + ((30 - hi - lo) as u64);
            let chain_idx = (i as u8) << 1;
            *prefix.borrow_mut(CHAIN_ADDRESS_POS) = chain_idx;
            chain!(stream, prefix, hi, &mut pk_input);
            *prefix.borrow_mut(CHAIN_ADDRESS_POS) = chain_idx + 1;
            chain!(stream, prefix, lo, &mut pk_input);
            i = i + 1;
        };

        // Checksum chains 32..34: base_2b(toByte(csum << 4, 2), 4, 3), i.e. the top three
        // nibbles of the 16-bit value `csum << 4` (csum <= 480): csum >> 8, >> 4, >> 0.
        let mut chain_idx: u8 = 32;
        while (chain_idx < 35) {
            let digit = ((csum >> ((34 - chain_idx) << 2)) & 0x0F) as u8;
            *prefix.borrow_mut(CHAIN_ADDRESS_POS) = chain_idx;
            chain!(stream, prefix, digit, &mut pk_input);
            chain_idx = chain_idx + 1;
        };

        reverse_chain_ends!(&mut pk_input);
        hash::sha2_256(pk_input)
    }

    /// Complete one chain (FIPS 205 Algorithm 5) from position `$start` to w - 1 and append
    /// its end, byte-reversed, to `$out`. Consumes the chain's 16-byte signature value from
    /// `$stream`.
    ///
    /// `$prefix`: the 85-byte chain hash prefix (a local, copied per step).
    macro fun chain(
        $stream: &mut vector<u8>,
        $prefix: vector<u8>,
        $start: u8,
        $out: &mut vector<u8>,
    ) {
        let start = $start;
        if (start == W_MINUS_1) {
            // Zero steps: the signature value is the chain end. Reverse it like the others.
            let mut value = vector[];
            utils::take16!(&mut value, $stream);
            utils::take16!($out, &mut value);
        } else {
            // First step hashes the signature value.
            let mut input = $prefix;
            input.push_back(start);
            utils::take16!(&mut input, $stream);
            let mut node = hash::sha2_256(input);

            // Remaining steps (hash addresses start + 1 ..= 14) hash the first 16 bytes of
            // the previous digest. Two steps per iteration halve the loop overhead.
            let mut j = start + 1;
            while (j < W_MINUS_2) {
                let mut input = $prefix;
                input.push_back(j);
                utils::push_digest16_86!(&mut input, &mut node);
                node = hash::sha2_256(input);

                let mut input = $prefix;
                input.push_back(j + 1);
                utils::push_digest16_86!(&mut input, &mut node);
                node = hash::sha2_256(input);
                j = j + 2;
            };
            if (j == W_MINUS_2) {
                let mut input = $prefix;
                input.push_back(j);
                utils::push_digest16_86!(&mut input, &mut node);
                node = hash::sha2_256(input);
            };

            utils::pop_digest16_reversed!($out, &mut node);
        }
    }

    /// Restore the byte order of the 35 chain ends in the T_len input (16 bytes each, from
    /// position 86). With constant positions, a swap costs a third of an indexed copy.
    macro fun reverse_chain_ends($v: &mut vector<u8>) {
        reverse16_at!($v, 86); reverse16_at!($v, 102); reverse16_at!($v, 118); reverse16_at!($v, 134); reverse16_at!($v, 150);
        reverse16_at!($v, 166); reverse16_at!($v, 182); reverse16_at!($v, 198); reverse16_at!($v, 214); reverse16_at!($v, 230);
        reverse16_at!($v, 246); reverse16_at!($v, 262); reverse16_at!($v, 278); reverse16_at!($v, 294); reverse16_at!($v, 310);
        reverse16_at!($v, 326); reverse16_at!($v, 342); reverse16_at!($v, 358); reverse16_at!($v, 374); reverse16_at!($v, 390);
        reverse16_at!($v, 406); reverse16_at!($v, 422); reverse16_at!($v, 438); reverse16_at!($v, 454); reverse16_at!($v, 470);
        reverse16_at!($v, 486); reverse16_at!($v, 502); reverse16_at!($v, 518); reverse16_at!($v, 534); reverse16_at!($v, 550);
        reverse16_at!($v, 566); reverse16_at!($v, 582); reverse16_at!($v, 598); reverse16_at!($v, 614); reverse16_at!($v, 630);
    }

    /// Reverse the 16 bytes at `$base` (a constant).
    macro fun reverse16_at($v: &mut vector<u8>, $base: u64) {
        vector::swap($v, $base, $base + 15); vector::swap($v, $base + 1, $base + 14);
        vector::swap($v, $base + 2, $base + 13); vector::swap($v, $base + 3, $base + 12);
        vector::swap($v, $base + 4, $base + 11); vector::swap($v, $base + 5, $base + 10);
        vector::swap($v, $base + 6, $base + 9); vector::swap($v, $base + 7, $base + 8);
    }
}
