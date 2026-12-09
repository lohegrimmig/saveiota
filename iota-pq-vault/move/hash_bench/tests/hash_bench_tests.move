/// Correctness + local gas statistics.
///   iota move test --statistics   (via `npm run hash-bench:test` in cli/)
/// prints per-test gas; the `bench_*` tests run exactly one verify's worth
/// of thash calls so the table is directly comparable.
#[test_only]
module iota_pq_hash_bench::hash_bench_tests;

use iota::hash as iota_hash;
use iota_pq_hash_bench::hash_bench;
use std::hash as std_hash;

const ITERS: u64 = 2099;

#[test]
fun known_answer_sha2_256() {
    assert!(
        std_hash::sha2_256(b"abc") == x"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
        0,
    );
}

#[test]
fun known_answer_blake2b256() {
    assert!(
        iota_hash::blake2b256(&b"abc") == x"bddd813c634239723171ef3fee98579b94964e3bb1cb3e427262c8c068d52319",
        1,
    );
}

#[test]
fun outputs_are_n_bytes_and_differ() {
    let s = hash_bench::thash_sha2(3);
    let b = hash_bench::thash_blake2b(3);
    let z = hash_bench::thash_baseline(3);
    assert!(s.length() == 16 && b.length() == 16 && z.length() == 16, 2);
    assert!(s != b, 3);
    assert!(hash_bench::raw_sha2(1, 102).length() == 32, 4);
    assert!(hash_bench::raw_blake2b(1, 102).length() == 32, 5);
}

#[test]
fun bench_thash_sha2_one_verify() { hash_bench::thash_sha2(ITERS); }

#[test]
fun bench_thash_blake2b_one_verify() { hash_bench::thash_blake2b(ITERS); }

#[test]
fun bench_thash_baseline_one_verify() { hash_bench::thash_baseline(ITERS); }

#[test]
fun bench_raw_sha2_624b() { hash_bench::raw_sha2(100, 624); }

#[test]
fun bench_raw_blake2b_624b() { hash_bench::raw_blake2b(100, 624); }

#[test]
fun bench_raw_baseline_624b() { hash_bench::raw_baseline(100, 624); }
