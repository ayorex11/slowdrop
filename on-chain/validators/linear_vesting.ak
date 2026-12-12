//// Reference validator for linear vesting.
//// A thin wrapper that dispatches on the redeemer and delegates to the
//// reusable logic in `contracts_library/vesting/linear.ak`. Consumers may use this script
//// as-is or embed the `linear` functions in their own validator.

use cardano/address.{VerificationKey}
use cardano/transaction.{OutputReference, Transaction, find_input, placeholder}
use contracts_library/vesting/linear
use contracts_library/vesting/types.{
  Cancel, Claim, VestingDatum, VestingRedeemer,
}

validator linear_vesting {
  spend(
    datum: Option<VestingDatum>,
    redeemer: VestingRedeemer,
    own_ref: OutputReference,
    self: Transaction,
  ) {
    expect Some(vesting_datum) = datum
    when redeemer is {
      Claim -> {
        expect Some(own_input) = find_input(self.inputs, own_ref)
        linear.validate_claim(vesting_datum, own_input.output, self)
      }
      Cancel -> linear.validate_cancel(vesting_datum, self)
    }
  }

  else(_) {
    fail
  }
}

// These tests exercise only the local wrapper's datum and own-input checks.
// The imported library's vesting behavior is covered by its own test suite.
test claim_without_datum_fails() fail {
  linear_vesting.spend(None, Claim, OutputReference {
    transaction_id: #"0000000000000000000000000000000000000000000000000000000000000000",
    output_index: 0,
  }, placeholder)
}

test cancel_without_datum_fails() fail {
  linear_vesting.spend(None, Cancel, OutputReference {
    transaction_id: #"0000000000000000000000000000000000000000000000000000000000000000",
    output_index: 0,
  }, placeholder)
}

test claim_with_missing_own_input_fails() fail {
  let datum = VestingDatum {
    beneficiary: VerificationKey(#"00000000000000000000000000000000000000000000000000000000"),
    locker: VerificationKey(#"00000000000000000000000000000000000000000000000000000000"),
    vesting: [],
    start_time: 1,
    end_time: 2,
    recovery_time: 3,
  }
  linear_vesting.spend(Some(datum), Claim, OutputReference {
    transaction_id: #"0000000000000000000000000000000000000000000000000000000000000000",
    output_index: 0,
  }, placeholder)
}
