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
- Aiken, MeshJS, Yaci DevKit, React and Vite

Our work is the campaign layer, campaign validation, position queries, amount calculations, the frontend and the tests.

## Setup

Use Linux, macOS or GitHub Codespaces (Yaci DevKit does not run on Windows). You need Node.js 22+, [yarn](https://yarnpkg.com), [just](https://github.com/casey/just), [Aiken](https://aiken-lang.org) 1.1.24 and Yaci DevKit (`npm install -g @bloxbean/yaci-devkit`).

```bash
cp .env.example .env                        # network: preprod
cp off-chain/.env.example off-chain/.env.local
```

For the off-chain preprod script, put your Demeter Blockfrost key and a **test** wallet mnemonic in `off-chain/.env.local`. Never commit that file.

## Run the frontend on preprod

```bash
cp frontend/.env.example frontend/.env.local   # set VITE_PROVIDER_KEY to your Demeter preprod Blockfrost key
just frontend                                  # opens http://localhost:3000
```

Use a CIP-30 wallet (for example Lace or Eternl) switched to **Preprod**. The provider key is bundled into the browser app, so use a throwaway key, never one that carries funds or secrets.

## Commands

| Task | Command |
|---|---|
| Build | `just build` |

| All tests; devnet may be skipped if Yaci DevKit is unavailable | `just test` |
| Require the devnet end-to-end test to run (stop any running devnet first) | `CARDANO_INIT_REQUIRE_DEVNET=1 just test` |

| All tests, including devnet end-to-end (stop any running devnet first) | `just test` |
| Frontend on preprod | `just frontend` |

| Persistent devnet | `just -f devnet/Justfile dev` |

## Library functions

| Function | Purpose |
|---|---|
| `validateCampaign` | Checks schedule, funding and recipients |
| `campaignBatches` | Validates the campaign and returns lock transaction parts in batches of up to 40 recipients |
| `findPositions` | Finds positions by recipient or organizer key hash |
| `computeAmounts` | Total, unlocked, claimed and claimable |
| `claimPosition` | Returns library transaction parts for a beneficiary claim |
| `recoverPosition` | Returns library transaction parts for organizer recovery, with a strict-after guard |

## Tested limits

A full batch of 40 recipients locks in one transaction on a local devnet (6,440 of 16,384 bytes), covered by an integration test. Claims near the end of a schedule keep a 1.5 ada minimum at the script until the end date; a devnet test covers this.

The ContractsLibrary validators are deployed unmodified and come pre-tested.

## Known limitations

- The vesting contract does not validate the lock transaction, so always build locks through `campaignBatches`.
- Position lookup reads outputs at the vesting script address; it does not prove that each output was created through the supported campaign builder. Treat indexed positions as application data, not proof that a lock was validated.
- Only ada rewards are supported.
- Campaign names are not stored on-chain.
- The library package is pinned to preview version 0.2.0. No independent audit of SlowDrop's integration is claimed; check current upstream security status before any Mainnet use.

## Validation evidence

The latest recorded checks were run in an isolated WSL Linux copy containing the project source, not in the Windows checkout:

- Aiken v1.1.24: `aiken check --skip-tests`, `aiken check` and `aiken build` passed; 8 on-chain test checks passed.
- Off-chain: `npm test` passed 25 unit tests and `npm run build` passed; all 6 validators were bundled into the TypeScript Blueprint.
- Devnet: `just build` passed, and `CARDANO_INIT_REQUIRE_DEVNET=1 just test` passed with 8 test files, 28 tests and no skips. The run covered GiftCard, campaign batching/position lookup/recovery, vesting lock/partial claim and the Yaci smoke test.

These results are the recorded WSL run; they should not be described as a fresh run in a Windows checkout.

- Campaign names are not stored on-chain; the frontend keeps them on the organizer's device.
- Position queries scan every UTxO at the shared vesting script address, which is fine for a demo but slows as usage grows.
- Claiming needs a little ada in the recipient's wallet for fees and collateral.
- Finished or recovered positions disappear from the lists.
- Recovery sends one transaction per recipient.


## Preprod deployment

| Item | Value |
|---|---|
| Vesting script address | `addr_test1wq3dukum8kmu960hemu584wg5mnxwxf3zsege9nkya4ghvg0mmkaq` |
| Script hash | `22de5b9b3db7c2e9f7cef943d5c8a6e667193114328c9676276a8bb1` |
| Policy IDs | None. Vesting mints no tokens. |
| Library version | `@contracts-library/meshjs` 0.2.0 (preview release, not audited) |

Recorded Preprod transaction references (their current explorer status and transaction details were not independently re-verified during this review):

- [Lock](https://preprod.cardanoscan.io/transaction/9b69480cf9d81773640ba2a5e4957d293d50ed2f8d11f4e40c6221fb8c77e5e7)
- [Claim](https://preprod.cardanoscan.io/transaction/98eb1f3fbc0d208fdecf8391cc8b3c3c4f5a3b3260b763371c9dcaa3df650efe)
- [Recover](https://preprod.cardanoscan.io/transaction/eef15ecbbad0044af92140a1411d655c5c8e2bfcc6de7e6904999e4144f34fdc)


Confirm each transaction's action, confirmation status and association with the documented script before relying on these links. Do not run the signing script below just to verify existing evidence; it submits new transactions.


To repeat it, set up `off-chain/.env.local`, then run from `off-chain/`: `npm run bundle-blueprint && npx tsx scripts/preprod.ts`
