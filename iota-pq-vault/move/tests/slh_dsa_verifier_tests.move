#[test_only]
module iota_pq_vault::slh_dsa_verifier_tests;

use iota_pq_vault::slh_dsa_sha2_128s as verifier;
use iota_pq_vault::slh_dsa_test_vectors as tv;

#[test]
fun verifies_noble_produced_signature() {
    assert!(verifier::verify(&tv::pk(), &tv::message(), &tv::signature()), 0);
}

#[test]
fun rejects_tampered_signature() {
    let mut sig = tv::signature();
    let b = *sig.borrow(0);
    *sig.borrow_mut(0) = b ^ 0x01;
    assert!(!verifier::verify(&tv::pk(), &tv::message(), &sig), 1);
}

#[test]
fun rejects_different_message() {
    let bad = b"not the signed message";
    assert!(!verifier::verify(&tv::pk(), &bad, &tv::signature()), 2);
}