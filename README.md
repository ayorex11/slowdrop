# SlowDrop: Vested Reward Campaigns

A Cardano app where a project or DAO locks rewards for its community, and the rewards unlock linearly on a fixed schedule enforced by a smart contract. Built for the Cardano DevX Hackathon 2026.

## Team

| Member | Role |
|---|---|
| Sammy | Contracts, deployment, pitch |
| Bold | Frontend, demo video |
| ayo | Off-chain, integration |

## How it works

1. **Create:** the organizer sets recipients, amounts, and start, end and recovery dates.
2. **Lock:** each recipient's reward is locked in its own vesting UTxO.
3. **Claim:** the recipient claims the unlocked part at any time. The rest stays locked.
4. **Recover:** after the recovery date, the organizer can take back what was never claimed.

## Built with

- [cardano-init](https://github.com/input-output-hk/cardano-init): project scaffold, including the starter gift card example
- [ContractsLibrary](https://github.com/input-output-hk/contracts-library): linear vesting validator and MeshJS builders (not written by us)
- Aiken, MeshJS, Yaci DevKit

Our work is the campaign layer, campaign validation, position queries, amount calculations and tests.

## Setup

Use Linux, macOS or GitHub Codespaces (Yaci DevKit does not run on Windows). You need Node.js 22+, [just](https://github.com/casey/just), [Aiken](https://aiken-lang.org) 1.1.24 and Yaci DevKit (`npm install -g @bloxbean/yaci-devkit`).

```bash
cp .env.example .env                        # network: preprod
cp off-chain/.env.example off-chain/.env.local
```

For preprod, put your Demeter Blockfrost key and a **test** wallet mnemonic in `off-chain/.env.local`. Never commit that file.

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

| Item | Value |
|---|---|
| Vesting script address | `addr_test1wq3dukum8kmu960hemu584wg5mnxwxf3zsege9nkya4ghvg0mmkaq` |
| Script hash | `22de5b9b3db7c2e9f7cef943d5c8a6e667193114328c9676276a8bb1` |
| Policy IDs | None. Vesting mints no tokens. |
| Library version | `@contracts-library/meshjs` 0.2.0 (preview release, not audited) |

End-to-end run:

- [Lock](https://preprod.cardanoscan.io/transaction/d5aa2caf060b7601d98ab2d25ded0312bcc8894db827c9522e876c49b1104000)
- [Claim](https://preprod.cardanoscan.io/transaction/eacb234a7bbc36b21278063942053f861046aa2c6613b96a5feb1aa37a1bf14f)
- [Recover](https://preprod.cardanoscan.io/transaction/3ff73679b7d212143719e21aa82b6f0b0d78cee70bf53212a1ad8e76caaa381b)

To repeat it, set up `off-chain/.env.local`, then run from `off-chain/`: `npm run bundle-blueprint && npx tsx scripts/preprod.ts`