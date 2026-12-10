/// Differential tests: optimized verifier vs. frozen reference implementation
/// (tests/slh_dsa_reference.move = verifier before the gas optimization).
///
/// For valid signatures AND for signatures/messages mutated at every structural
/// region (R, FORS secret leaves, FORS auth paths, each hypertree layer's WOTS+
/// signature and XMSS auth path), both implementations must produce
/// byte-identical FORS roots and hypertree roots (verify = ht_root == pk_root).
/// Mutating R or the message changes H_msg and therefore every index/path taken.
#[test_only]
module iota_pq_vault::slh_dsa_differential_tests;

use iota_pq_vault::slh_dsa_reference as reference;
use iota_pq_vault::slh_dsa_sha2_128s as optimized;
use iota_pq_vault::slh_dsa_test_vectors as tv;
use iota_pq_vault::vault_test_vectors as vtv;

const HT_OFF: u64 = 2928;
const XMSS_BYTES: u64 = 704;
const WOTS_BYTES: u64 = 560;

fun assert_same(pk: &vector<u8>, msg: &vector<u8>, sig: &vector<u8>, code: u64) {
    let (f_ref, h_ref) = reference::roots(pk, msg, sig);
    let (f_opt, h_opt) = optimized::test_roots(pk, msg, sig);
    assert!(f_ref.length() == 16 && h_ref.length() == 16, code);
    assert!(f_opt == f_ref, code + 1);
    assert!(h_opt == h_ref, code + 2);
}

fun flipped(sig: &vector<u8>, off: u64, mask: u8): vector<u8> {
    let mut s = *sig;
    let b = *s.borrow(off);
    *s.borrow_mut(off) = b ^ mask;
    s
}

#[test]
fun valid_noble_vector_identical() {
    assert_same(&tv::pk(), &tv::message(), &tv::signature(), 100);
    assert!(optimized::verify(&tv::pk(), &tv::message(), &tv::signature()), 198);
    assert!(reference::verify(&tv::pk(), &tv::message(), &tv::signature()), 199);
}

#[test]
fun valid_vault_vectors_identical() {
    let pk = vtv::slh_dsa_pk();
    assert_same(&pk, &vtv::withdraw_payload_0(), &vtv::withdraw_slh_sig_0(), 200);
    assert_same(&pk, &vtv::stake_payload_0(), &vtv::stake_slh_sig_0(), 210);
    assert_same(&pk, &vtv::unstake_payload_0(), &vtv::unstake_slh_sig_0(), 220);
    assert_same(&pk, &vtv::rotate_payload_0(), &vtv::rotate_slh_sig_0(), 230);
    assert!(optimized::verify(&pk, &vtv::withdraw_payload_0(), &vtv::withdraw_slh_sig_0()), 299);
    assert!(!optimized::verify(&pk, &vtv::stake_payload_0(), &vtv::withdraw_slh_sig_0()), 298);
}

#[test]
fun mutated_r_and_message_identical() {
    let pk = tv::pk();
    let sig = tv::signature();
    // R changes H_msg → different FORS indices, tree and leaf index.
    assert_same(&pk, &tv::message(), &flipped(&sig, 0, 0x01), 300);
    assert_same(&pk, &tv::message(), &flipped(&sig, 15, 0x80), 310);
    assert_same(&pk, &b"different message", &sig, 320);
    assert_same(&pk, &vector[], &sig, 330);
}

#[test]
fun mutated_fors_identical() {
    let pk = tv::pk();
    let msg = tv::message();
    let sig = tv::signature();
    // FORS tree t: sk at 16 + t*208, auth path at 16 + t*208 + 16 .. + 208.
    assert_same(&pk, &msg, &flipped(&sig, 16, 0x01), 400);           // tree 0 sk
    assert_same(&pk, &msg, &flipped(&sig, 16 + 16, 0x02), 410);      // tree 0 auth[0]
    assert_same(&pk, &msg, &flipped(&sig, 16 + 207, 0x04), 420);     // tree 0 auth[11]
    assert_same(&pk, &msg, &flipped(&sig, 16 + 7 * 208 + 50, 0x08), 430);
    assert_same(&pk, &msg, &flipped(&sig, 16 + 13 * 208, 0x10), 440); // tree 13 sk
    assert_same(&pk, &msg, &flipped(&sig, HT_OFF - 1, 0x20), 450);    // last FORS byte
}

/// Mutate chain 0, chain 17, chain 34 of the WOTS+ signature and the first and
/// last XMSS auth-path node of hypertree layer `layer`.
fun check_layer(layer: u64) {
    let pk = tv::pk();
    let msg = tv::message();
    let sig = tv::signature();
    let base = HT_OFF + layer * XMSS_BYTES;
    let code = 1000 + layer * 100;
    assert_same(&pk, &msg, &flipped(&sig, base, 0x01), code);
    assert_same(&pk, &msg, &flipped(&sig, base + 17 * 16 + 3, 0x40), code + 10);
    assert_same(&pk, &msg, &flipped(&sig, base + WOTS_BYTES - 1, 0x80), code + 20);
    assert_same(&pk, &msg, &flipped(&sig, base + WOTS_BYTES, 0x01), code + 30);
    assert_same(&pk, &msg, &flipped(&sig, base + XMSS_BYTES - 1, 0x01), code + 40);
}

#[test] fun mutated_hypertree_layer_0_identical() { check_layer(0) }
#[test] fun mutated_hypertree_layer_1_identical() { check_layer(1) }
#[test] fun mutated_hypertree_layer_2_identical() { check_layer(2) }
#[test] fun mutated_hypertree_layer_3_identical() { check_layer(3) }
#[test] fun mutated_hypertree_layer_4_identical() { check_layer(4) }
#[test] fun mutated_hypertree_layer_5_identical() { check_layer(5) }
#[test] fun mutated_hypertree_layer_6_identical() { check_layer(6) }

/// Known answer: SHA-256(pk_seed || 0^48 || adrs_c || m)[0..16], computed with Python hashlib.
#[test]
fun thash_known_answer() {
    let ps = x"000102030405060708090a0b0c0d0e0f";
    let adrs = x"01000000000000002a03000000070000000500000009";
    let m = x"f0f1f2f3f4f5f6f7f8f9fafbfcfdfeff";
    assert!(optimized::test_thash(&ps, &adrs, &m) == x"f9c1a630380763475ea72d8dafe4257f", 500);
}
