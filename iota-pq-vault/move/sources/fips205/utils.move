/// Byte manipulation helpers for SLH-DSA verification.
///
/// ## Gas model
///
/// On IOTA, almost all of the verification cost comes from two per-transaction counters that
/// only ever grow: the number of executed instructions and the total abstract size of the
/// values pushed onto the operand stack. Beyond the 700th native call of a transaction, a
/// native's cost (SHA-256: `52 + 2 * input_len`) is added to the instruction counter as well.
/// Each counter is priced in tiers that rise to 100x (from 200k instructions and from 1M
/// pushed bytes). One verification passes both thresholds, so every saved instruction and
/// every saved pushed byte is worth the same, and the cheapest code minimizes
/// `instructions + pushed bytes`:
///
/// - `VecPopBack`, `VecPushBack` and `VecSwap` push no abstract bytes.
/// - Reading a `u8` through a reference (`v[i]`) pushes 24 bytes (reference and value),
///   copying an integer local 16, a reference 8, a vector its length.
/// - Constants are cheap (1 byte); the compiler folds constant index arithmetic.
/// - A loop costs ~45 units per iteration for its counter alone.
///
/// Byte moves are therefore unrolled macros built on pop/push, and the signature is consumed
/// as a reversed byte *stream* (see `to_stream`) instead of being read by index.
///
/// All macros assume `n = 16`, which holds for every supported (SHA2-128) parameter set.
module fips205::utils {

    /// Turn `v` into a stream: a reversed copy, so that `pop_back` yields `v[0]`, `v[1]`, ...
    public(package) fun to_stream(v: &vector<u8>): vector<u8> {
        let mut src = *v;
        let mut out = vector[];
        drain(&mut out, &mut src);
        out
    }

    /// Append all of `v` to `dst`, at ~1/3 of the cost of an indexed copy loop.
    public(package) fun append(dst: &mut vector<u8>, v: &vector<u8>) {
        let mut stream = to_stream(v);
        drain(dst, &mut stream);
    }

    /// Move all bytes of `src` to the end of `dst` in pop order, leaving `src` empty.
    fun drain(dst: &mut vector<u8>, src: &mut vector<u8>) {
        let mut len = src.length();
        while (len >= 64) {
            take16!(dst, src);
            take16!(dst, src);
            take16!(dst, src);
            take16!(dst, src);
            len = len - 64;
        };
        while (len >= 16) {
            take16!(dst, src);
            len = len - 16;
        };
        while (len > 0) {
            dst.push_back(src.pop_back());
            len = len - 1;
        };
    }

    // The byte-moving macros below use their reference arguments directly instead of binding
    // them to locals: re-borrowing (`&mut v`) costs the same as copying a bound reference, and
    // the binding itself would add a borrow and a store per call. Arguments are therefore
    // evaluated at every use and must be plain references (`&mut local` or a reference
    // variable).

    /// Move the next 16 bytes of the stream `$src` to the end of `$dst`, in stream order.
    public(package) macro fun take16($dst: &mut vector<u8>, $src: &mut vector<u8>) {
        vector::push_back($dst, vector::pop_back($src));
        vector::push_back($dst, vector::pop_back($src));
        vector::push_back($dst, vector::pop_back($src));
        vector::push_back($dst, vector::pop_back($src));
        vector::push_back($dst, vector::pop_back($src));
        vector::push_back($dst, vector::pop_back($src));
        vector::push_back($dst, vector::pop_back($src));
        vector::push_back($dst, vector::pop_back($src));
        vector::push_back($dst, vector::pop_back($src));
        vector::push_back($dst, vector::pop_back($src));
        vector::push_back($dst, vector::pop_back($src));
        vector::push_back($dst, vector::pop_back($src));
        vector::push_back($dst, vector::pop_back($src));
        vector::push_back($dst, vector::pop_back($src));
        vector::push_back($dst, vector::pop_back($src));
        vector::push_back($dst, vector::pop_back($src));
    }

    /// Drop the last 16 bytes of the 32-byte digest `$h`, then move its first 16 bytes to the
    /// end of `$dst` in *reverse* order, leaving `$h` empty. Callers restore the order with
    /// `swap`s at constant positions (`push_digest16_86`, `push_digest16_102`).
    public(package) macro fun pop_digest16_reversed($dst: &mut vector<u8>, $h: &mut vector<u8>) {
        vector::pop_back($h); vector::pop_back($h); vector::pop_back($h); vector::pop_back($h);
        vector::pop_back($h); vector::pop_back($h); vector::pop_back($h); vector::pop_back($h);
        vector::pop_back($h); vector::pop_back($h); vector::pop_back($h); vector::pop_back($h);
        vector::pop_back($h); vector::pop_back($h); vector::pop_back($h); vector::pop_back($h);
        vector::push_back($dst, vector::pop_back($h));
        vector::push_back($dst, vector::pop_back($h));
        vector::push_back($dst, vector::pop_back($h));
        vector::push_back($dst, vector::pop_back($h));
        vector::push_back($dst, vector::pop_back($h));
        vector::push_back($dst, vector::pop_back($h));
        vector::push_back($dst, vector::pop_back($h));
        vector::push_back($dst, vector::pop_back($h));
        vector::push_back($dst, vector::pop_back($h));
        vector::push_back($dst, vector::pop_back($h));
        vector::push_back($dst, vector::pop_back($h));
        vector::push_back($dst, vector::pop_back($h));
        vector::push_back($dst, vector::pop_back($h));
        vector::push_back($dst, vector::pop_back($h));
        vector::push_back($dst, vector::pop_back($h));
        vector::push_back($dst, vector::pop_back($h));
    }

    /// Append the first 16 bytes of the 32-byte digest `$h` to the 86-byte `$dst` (they land
    /// at positions 86..101). Leaves `$h` empty.
    public(package) macro fun push_digest16_86($dst: &mut vector<u8>, $h: &mut vector<u8>) {
        pop_digest16_reversed!($dst, $h);
        vector::swap($dst, 86, 101); vector::swap($dst, 87, 100);
        vector::swap($dst, 88, 99); vector::swap($dst, 89, 98);
        vector::swap($dst, 90, 97); vector::swap($dst, 91, 96);
        vector::swap($dst, 92, 95); vector::swap($dst, 93, 94);
    }

    /// Append the first 16 bytes of the 32-byte digest `$h` to the 102-byte `$dst` (they land
    /// at positions 102..117). Leaves `$h` empty.
    public(package) macro fun push_digest16_102($dst: &mut vector<u8>, $h: &mut vector<u8>) {
        pop_digest16_reversed!($dst, $h);
        vector::swap($dst, 102, 117); vector::swap($dst, 103, 116);
        vector::swap($dst, 104, 115); vector::swap($dst, 105, 114);
        vector::swap($dst, 106, 113); vector::swap($dst, 107, 112);
        vector::swap($dst, 108, 111); vector::swap($dst, 109, 110);
    }

    /// Append the first 16 bytes of `$src` to `$dst`, leaving `$src` unchanged.
    public(package) macro fun push16($dst: &mut vector<u8>, $src: &vector<u8>) {
        vector::push_back($dst, *vector::borrow($src, 0));
        vector::push_back($dst, *vector::borrow($src, 1));
        vector::push_back($dst, *vector::borrow($src, 2));
        vector::push_back($dst, *vector::borrow($src, 3));
        vector::push_back($dst, *vector::borrow($src, 4));
        vector::push_back($dst, *vector::borrow($src, 5));
        vector::push_back($dst, *vector::borrow($src, 6));
        vector::push_back($dst, *vector::borrow($src, 7));
        vector::push_back($dst, *vector::borrow($src, 8));
        vector::push_back($dst, *vector::borrow($src, 9));
        vector::push_back($dst, *vector::borrow($src, 10));
        vector::push_back($dst, *vector::borrow($src, 11));
        vector::push_back($dst, *vector::borrow($src, 12));
        vector::push_back($dst, *vector::borrow($src, 13));
        vector::push_back($dst, *vector::borrow($src, 14));
        vector::push_back($dst, *vector::borrow($src, 15));
    }

    /// Append 3 zero bytes to `$dst`.
    public(package) macro fun push_zeros3($dst: &mut vector<u8>) {
        vector::push_back($dst, 0); vector::push_back($dst, 0); vector::push_back($dst, 0);
    }

    /// Append 4 zero bytes to `$dst`.
    public(package) macro fun push_zeros4($dst: &mut vector<u8>) {
        vector::push_back($dst, 0); vector::push_back($dst, 0);
        vector::push_back($dst, 0); vector::push_back($dst, 0);
    }

    /// Append `$n` zero bytes to `$dst`.
    public(package) macro fun push_zeros($dst: &mut vector<u8>, $n: u64) {
        let d = $dst;
        let mut i = $n;
        while (i > 0) {
            d.push_back(0);
            i = i - 1;
        };
    }

    /// Append `$x` (< 2^16) as 4 big-endian bytes (FIPS 205 `toByte(x, 4)`). Tree indices
    /// within FORS and XMSS trees are below 2^16 for all supported parameter sets.
    public(package) macro fun push_u32_small($dst: &mut vector<u8>, $x: u64) {
        vector::push_back($dst, 0);
        vector::push_back($dst, 0);
        vector::push_back($dst, (($x >> 8) as u8));
        vector::push_back($dst, (($x & 0xFF) as u8));
    }

    /// Append `$x` (< 2^32) as 4 big-endian bytes (FIPS 205 `toByte(x, 4)`).
    public(package) macro fun push_u32($dst: &mut vector<u8>, $x: u64) {
        let d = $dst;
        let x = $x;
        d.push_back(((x >> 24) as u8));
        d.push_back((((x >> 16) & 0xFF) as u8));
        d.push_back((((x >> 8) & 0xFF) as u8));
        d.push_back(((x & 0xFF) as u8));
    }

    /// Append `$x` as 8 big-endian bytes (FIPS 205 `toByte(x, 8)`).
    public(package) macro fun push_u64($dst: &mut vector<u8>, $x: u64) {
        let d = $dst;
        let x = $x;
        d.push_back(((x >> 56) as u8));
        d.push_back((((x >> 48) & 0xFF) as u8));
        d.push_back((((x >> 40) & 0xFF) as u8));
        d.push_back((((x >> 32) & 0xFF) as u8));
        d.push_back((((x >> 24) & 0xFF) as u8));
        d.push_back((((x >> 16) & 0xFF) as u8));
        d.push_back((((x >> 8) & 0xFF) as u8));
        d.push_back(((x & 0xFF) as u8));
    }

    /// Append `v[start .. end]` to `dst`. Only used for a few short, one-off copies.
    public(package) fun append_range(dst: &mut vector<u8>, v: &vector<u8>, start: u64, end: u64) {
        let mut i = start;
        while (i < end) {
            dst.push_back(v[i]);
            i = i + 1;
        };
    }

    /// Interpret bytes `v[start .. start+len]` as a big-endian unsigned integer (`len <= 8`).
    public(package) fun to_int(v: &vector<u8>, start: u64, len: u64): u64 {
        let mut result: u64 = 0;
        let mut i = 0;
        while (i < len) {
            result = (result << 8) | (v[start + i] as u64);
            i = i + 1;
        };
        result
    }

    /// Extract base-2^b digits from a byte string (FIPS 205 Algorithm 4, `base_2b`).
    ///
    /// Reads bits from `input` MSB-first, extracting `out_len` values of `b` bits each.
    /// Used for the FORS leaf indices (`b = a`, `out_len = k`); the WOTS+ digits are
    /// extracted inline in `wots.move`.
    public(package) fun base_2b(input: &vector<u8>, b: u64, out_len: u64): vector<u64> {
        let mut result = vector[];
        let mut inn: u64 = 0;
        let mut bits: u64 = 0;
        let mut total: u64 = 0;
        let mask = (1u64 << (b as u8)) - 1;
        let mut out = 0;
        while (out < out_len) {
            while (bits < b) {
                total = (total << 8) | (input[inn] as u64);
                inn = inn + 1;
                bits = bits + 8;
            };
            bits = bits - b;
            result.push_back((total >> (bits as u8)) & mask);
            out = out + 1;
        };
        result
    }
}
