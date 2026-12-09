#[test_only]
module iota_pq_vault::pq_vault_tests;

use iota::coin;
use iota::ed25519;
use iota::iota::IOTA;
use iota::test_scenario;
use iota_pq_vault::pq_vault;
use iota_pq_vault::slh_dsa_sha2_128s;
use iota_pq_vault::vault_test_vectors as tv;

const NANOS: u64 = 1_000_000_000;

#[test]
fun hybrid_withdraw_payload_signatures_verify() {
    let payload = tv::withdraw_payload_0();
    assert!(
        ed25519::ed25519_verify(&tv::withdraw_ed25519_sig_0(), &tv::ed25519_pk(), &payload),
        0,
    );
    assert!(slh_dsa_sha2_128s::verify(&tv::slh_dsa_pk(), &payload, &tv::withdraw_slh_sig_0()), 1);
}

#[test]
fun hybrid_stake_and_unstake_payloads_verify() {
    let stake_payload = tv::stake_payload_0();
    assert!(
        ed25519::ed25519_verify(&tv::stake_ed25519_sig_0(), &tv::ed25519_pk(), &stake_payload),
        10,
    );
    assert!(slh_dsa_sha2_128s::verify(&tv::slh_dsa_pk(), &stake_payload, &tv::stake_slh_sig_0()), 11);

    let unstake_payload = tv::unstake_payload_0();
    assert!(
        ed25519::ed25519_verify(&tv::unstake_ed25519_sig_0(), &tv::ed25519_pk(), &unstake_payload),
        12,
    );
    assert!(
        slh_dsa_sha2_128s::verify(&tv::slh_dsa_pk(), &unstake_payload, &tv::unstake_slh_sig_0()),
        13,
    );
}

#[test]
fun withdraw_success_with_hybrid_auth() {
    let owner = @0xA11CE;
    let mut scenario = test_scenario::begin(owner);
  {
        let ctx = scenario.ctx();
        let mut vault = pq_vault::new_vault_for_testing<IOTA>(tv::chain_id_bytes(), tv::ed25519_pk(), tv::slh_dsa_pk(), ctx);
        pq_vault::fund_for_testing(&mut vault, coin::mint_for_testing(5 * NANOS, ctx));
        pq_vault::withdraw_with_payload_for_testing(
            &mut vault,
            tv::recipient_addr(),
            tv::withdraw_amount(),
            tv::withdraw_payload_0(),
            tv::withdraw_ed25519_sig_0(),
            tv::withdraw_slh_sig_0(),
            ctx,
        );
        assert!(pq_vault::nonce(&vault) == 1, 2);
        assert!(pq_vault::balance_value(&vault) == 4 * NANOS, 3);
        pq_vault::deliver_vault_for_testing(vault, owner);
    };
    scenario.end();
}

#[test]
#[expected_failure(abort_code = pq_vault::EInsufficientBalance)]
fun withdraw_insufficient_balance_fail_fast() {
    let owner = @0xA11CE;
    let mut scenario = test_scenario::begin(owner);
  {
        let ctx = scenario.ctx();
        let mut vault = pq_vault::new_vault_for_testing<IOTA>(tv::chain_id_bytes(), tv::ed25519_pk(), tv::slh_dsa_pk(), ctx);
        pq_vault::withdraw_with_payload_for_testing(
            &mut vault,
            tv::recipient_addr(),
            tv::withdraw_amount(),
            tv::withdraw_payload_0(),
            tv::withdraw_ed25519_sig_0(),
            tv::withdraw_slh_sig_0(),
            ctx,
        );
        pq_vault::deliver_vault_for_testing(vault, owner);
    };
    scenario.end();
}

#[test]
#[expected_failure(abort_code = pq_vault::EInvalidEd25519)]
fun withdraw_bad_ed25519_rejected() {
    let owner = @0xA11CE;
    let mut scenario = test_scenario::begin(owner);
  {
        let ctx = scenario.ctx();
        let mut vault = pq_vault::new_vault_for_testing<IOTA>(tv::chain_id_bytes(), tv::ed25519_pk(), tv::slh_dsa_pk(), ctx);
        pq_vault::fund_for_testing(&mut vault, coin::mint_for_testing(5 * NANOS, ctx));
        pq_vault::withdraw_with_payload_for_testing(
            &mut vault,
            tv::recipient_addr(),
            tv::withdraw_amount(),
            tv::withdraw_payload_0(),
            tv::bad_ed25519_sig(),
            tv::withdraw_slh_sig_0(),
            ctx,
        );
        pq_vault::deliver_vault_for_testing(vault, owner);
    };
    scenario.end();
}

#[test]
#[expected_failure(abort_code = pq_vault::EInvalidSlhDsa)]
fun withdraw_bad_slh_rejected() {
    let owner = @0xA11CE;
    let mut scenario = test_scenario::begin(owner);
  {
        let ctx = scenario.ctx();
        let mut vault = pq_vault::new_vault_for_testing<IOTA>(tv::chain_id_bytes(), tv::ed25519_pk(), tv::slh_dsa_pk(), ctx);
        pq_vault::fund_for_testing(&mut vault, coin::mint_for_testing(5 * NANOS, ctx));
        let mut bad = tv::withdraw_slh_sig_0();
        let b = *bad.borrow(1);
        *bad.borrow_mut(1) = b ^ 0xff;
        pq_vault::withdraw_with_payload_for_testing(
            &mut vault,
            tv::recipient_addr(),
            tv::withdraw_amount(),
            tv::withdraw_payload_0(),
            tv::withdraw_ed25519_sig_0(),
            bad,
            ctx,
        );
        pq_vault::deliver_vault_for_testing(vault, owner);
    };
    scenario.end();
}

#[test]
#[expected_failure(abort_code = pq_vault::EInvalidEd25519)]
fun withdraw_replay_rejected() {
    let owner = @0xA11CE;
    let mut scenario = test_scenario::begin(owner);
  {
        let ctx = scenario.ctx();
        let mut vault = pq_vault::new_vault_for_testing<IOTA>(tv::chain_id_bytes(), tv::ed25519_pk(), tv::slh_dsa_pk(), ctx);
        pq_vault::fund_for_testing(&mut vault, coin::mint_for_testing(10 * NANOS, ctx));
        pq_vault::withdraw_with_payload_for_testing(
            &mut vault,
            tv::recipient_addr(),
            tv::withdraw_amount(),
            tv::withdraw_payload_0(),
            tv::withdraw_ed25519_sig_0(),
            tv::withdraw_slh_sig_0(),
            ctx,
        );
        // Production path re-derives payload with the incremented nonce; replayed sigs must fail.
        pq_vault::withdraw(
            &mut vault,
            tv::recipient_addr(),
            tv::withdraw_amount(),
            tv::withdraw_ed25519_sig_0(),
            tv::withdraw_slh_sig_0(),
            ctx,
        );
        pq_vault::deliver_vault_for_testing(vault, owner);
    };
    scenario.end();
}

#[test]
fun rotate_keys_success() {
    let owner = @0xA11CE;
    let mut scenario = test_scenario::begin(owner);
  {
        let ctx = scenario.ctx();
        let mut vault = pq_vault::new_vault_for_testing<IOTA>(tv::chain_id_bytes(), tv::ed25519_pk(), tv::slh_dsa_pk(), ctx);
        pq_vault::rotate_keys_with_payload_for_testing(
            &mut vault,
            tv::ed25519_pk(),
            tv::slh_dsa_pk(),
            pq_vault::scheme_ed25519_plus_slh_dsa_sha2_128s(),
            tv::rotate_payload_0(),
            tv::rotate_ed25519_sig_0(),
            tv::rotate_slh_sig_0(),
        );
        assert!(pq_vault::nonce(&vault) == 1, 10);
        pq_vault::deliver_vault_for_testing(vault, owner);
    };
    scenario.end();
}
// ── shared-vault ownership model (V2.1) ──────────────────────────────────────

#[test]
fun create_vault_produces_shared_object_not_owned_by_creator() {
    let creator = @0xA11CE;
    let stranger = @0xB0B;
    let mut scenario = test_scenario::begin(creator);
    {
        pq_vault::create_vault<IOTA>(
            tv::ed25519_pk(),
            tv::slh_dsa_pk(),
            pq_vault::scheme_ed25519_plus_slh_dsa_sha2_128s(),
            tv::chain_id_bytes(),
            scenario.ctx(),
        );
    };
    scenario.next_tx(stranger);
    {
        assert!(!test_scenario::has_most_recent_for_address<pq_vault::PQVault<IOTA>>(creator), 20);
        assert!(test_scenario::has_most_recent_shared<pq_vault::PQVault<IOTA>>(), 21);
        let vault = scenario.take_shared<pq_vault::PQVault<IOTA>>();
        assert!(pq_vault::owner(&vault) == creator, 22);
        assert!(pq_vault::nonce(&vault) == 0, 23);
        test_scenario::return_shared(vault);
    };
    scenario.end();
}

/// Losing the creator's gas key must not freeze the vault: any sender holding valid
/// hybrid signatures can drive a withdraw.
#[test]
fun shared_vault_withdraw_from_different_sender() {
    let creator = @0xA11CE;
    let new_gas_wallet = @0xB0B;
    let mut scenario = test_scenario::begin(creator);
    {
        let ctx = scenario.ctx();
        let mut vault = pq_vault::new_vault_for_testing<IOTA>(tv::chain_id_bytes(), tv::ed25519_pk(), tv::slh_dsa_pk(), ctx);
        pq_vault::fund_for_testing(&mut vault, coin::mint_for_testing(5 * NANOS, ctx));
        pq_vault::share_vault_for_testing(vault);
    };
    scenario.next_tx(new_gas_wallet);
    {
        let mut vault = scenario.take_shared<pq_vault::PQVault<IOTA>>();
        pq_vault::withdraw_with_payload_for_testing(
            &mut vault,
            tv::recipient_addr(),
            tv::withdraw_amount(),
            tv::withdraw_payload_0(),
            tv::withdraw_ed25519_sig_0(),
            tv::withdraw_slh_sig_0(),
            scenario.ctx(),
        );
        assert!(pq_vault::nonce(&vault) == 1, 30);
        assert!(pq_vault::balance_value(&vault) == 4 * NANOS, 31);
        test_scenario::return_shared(vault);
    };
    scenario.end();
}

/// Shared does not mean unauthenticated: a stranger without valid signatures is rejected.
#[test]
#[expected_failure(abort_code = pq_vault::EInvalidEd25519)]
fun shared_vault_withdraw_by_stranger_with_bad_sig_fails() {
    let creator = @0xA11CE;
    let attacker = @0xBAD;
    let mut scenario = test_scenario::begin(creator);
    {
        let ctx = scenario.ctx();
        let mut vault = pq_vault::new_vault_for_testing<IOTA>(tv::chain_id_bytes(), tv::ed25519_pk(), tv::slh_dsa_pk(), ctx);
        pq_vault::fund_for_testing(&mut vault, coin::mint_for_testing(5 * NANOS, ctx));
        pq_vault::share_vault_for_testing(vault);
    };
    scenario.next_tx(attacker);
    {
        let mut vault = scenario.take_shared<pq_vault::PQVault<IOTA>>();
        let mut bad_sig = tv::withdraw_ed25519_sig_0();
        let b0 = bad_sig[0];
        *bad_sig.borrow_mut(0) = b0 ^ 1;
        pq_vault::withdraw_with_payload_for_testing(
            &mut vault,
            attacker,
            tv::withdraw_amount(),
            tv::withdraw_payload_0(),
            bad_sig,
            tv::withdraw_slh_sig_0(),
            scenario.ctx(),
        );
        test_scenario::return_shared(vault);
    };
    scenario.end();
}
