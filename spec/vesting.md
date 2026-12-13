# Vested Reward Campaigns: specification

Status: written by bigayo. Sammydev checks every on-chain rule below against
the ContractsLibrary vesting `spec.md`.

The on-chain vesting validator is the ContractsLibrary `linear_vesting`
contract, used unmodified. We did not write it. This document describes how
SlowDrop uses it and which rules our off-chain code adds.

## Actors
- **Organizer (locker):** funds a campaign. Can recover unclaimed funds only after the recovery date.
- **Recipient (beneficiary):** claims the part that has unlocked.

## Assets
Ada only. Each recipient has one vesting UTxO. It holds the locked lovelace and an inline datum.

## Datum (one per recipient)
| Field | Meaning |
|---|---|
| beneficiary | Recipient's key hash |
| locker | Organizer's key hash |
| vesting | List with one entry: policy ID "", asset name "", total |
| startTime | POSIX ms; nothing is unlocked before this |
| endTime | POSIX ms; everything is unlocked from here |
| recoveryTime | POSIX ms; organizer may recover after this |

## Redeemers
- **Claim:** recipient takes the unlocked part. The rest stays at the script.
- **Cancel:** organizer takes back what remains, strictly after recoveryTime.
  It takes everything still at the script, including rewards that have unlocked but were not claimed, so recipients should claim before recoveryTime. A recipient can still claim after recoveryTime until the organizer recovers.

## Unlock rule
Linear between startTime and endTime (library function `vestedQuantity`).

## Rules enforced by our off-chain code (the contract does NOT check the lock)
1. startTime < endTime < recoveryTime.
2. recoveryTime is in the future at lock time (otherwise the organizer could lock and recover at once).
3. Every recipient address is valid and every amount is at least 2 ada (the minimum for a vesting UTxO).
4. The organizer wallet covers all amounts plus fees.
5. `recoverPosition` refuses validFrom <= recoveryTime. The library builder allows equality; the specification requires strictly after.
6. At most 40 recipients per lock transaction.

## Invariants
- The schedule in the datum cannot change after locking.
- Before recoveryTime the organizer cannot take funds.
- A claim never pays more than the unlocked amount minus what was already claimed.

## Known limitations
- Only ada. Wallet key hashes only (no script beneficiaries).
- Campaign names are not stored on-chain.
- The library is a preview release and has not been audited.