#[test_only]
module iota_pq_vault::slh_dsa_verifier_tests;

/// Cross-check: signatures produced by @noble/post-quantum (the CLI signer) must verify
/// against the vendored fips205-move verifier.
use fips205::slh_dsa_sha2_128s as verifier;
use iota_pq_vault::slh_dsa_test_vectors as tv;

#[test]
fun verifies_noble_produced_signature() {
    assert!(verifier::verify(&tv::message(), &tv::signature(), &tv::pk()), 0);
}

#[test]
fun rejects_tampered_signature() {
    let mut sig = tv::signature();
    let b = *sig.borrow(0);
    *sig.borrow_mut(0) = b ^ 0x01;
    assert!(!verifier::verify(&tv::message(), &sig, &tv::pk()), 1);
}

#[test]
fun rejects_different_message() {
    let bad = b"not the signed message";
    assert!(!verifier::verify(&bad, &tv::signature(), &tv::pk()), 2);
}