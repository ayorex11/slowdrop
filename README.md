# SlowDrop: Vested Reward Campaigns

A Cardano app where a project or DAO locks rewards for its community, and the rewards unlock linearly on a fixed schedule enforced by a smart contract. Built for the Cardano DevX Hackathon 2026.


## How it works

1. **Create:** the organizer sets recipients, amounts, and start, end and recovery dates.
2. **Lock:** each recipient's reward is locked in its own vesting UTxO, up to 40 per transaction.
3. **Claim:** the recipient claims the unlocked part at any time. The rest stays locked.
4. **Recover:** after the recovery date, the organizer can take back what was never claimed.

## Built with

- [cardano-init](https://github.com/input-output-hk/cardano-init): project scaffold
- [ContractsLibrary](https://github.com/input-output-hk/contracts-library): linear vesting validator and MeshJS builders (not written by us)
- Aiken, MeshJS, Yaci DevKit

Our work is the campaign layer, campaign validation, position queries, amount calculations and tests.

## Setup

Use Linux, macOS or GitHub Codespaces (Yaci DevKit does not run on Windows).

```bash
cp .env.example .env                        # network: preprod
cp off-chain/.env.example off-chain/.env.local
```

For preprod, put your Demeter key and a **test** wallet mnemonic in `off-chain/.env.local`. Never commit that file.

## Commands

| Task | Command |
|---|---|
| Build | `just build` |
| All tests, including devnet end-to-end (stop any running devnet first) | `just test` |
| Persistent devnet | `just -f devnet/Justfile dev` |

## Library functions

| Function | Purpose |
|---|---|
| `validateCampaign` | Checks schedule, funding and recipients |
| `campaignBatches` | Builds the lock batches |
| `findPositions` | Finds positions by recipient or organizer key hash |
| `computeAmounts` | Total, unlocked, claimed and claimable |
| `claimPosition` | Claims the unlocked part |
| `recoverPosition` | Organizer recovery after the recovery date |

## Known limitations

- The vesting contract does not validate the lock transaction, so always build locks through `campaignBatches`.
- Only ada rewards are supported.
- Campaign names are not stored on-chain.

## Preprod deployment

Pending. Script addresses and policy IDs will be listed here.