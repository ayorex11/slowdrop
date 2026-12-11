import { deserializeAddress } from "@meshsdk/core";
import {
  cancelParts,
  claimParts,
  lockParts,
  type VestingDatum,
} from "@contracts-library/meshjs";
import type { CampaignInput, Lovelace } from "./types.js";
import type { ChainPosition } from "./positions.js";
import { validateCampaign } from "./validate.js";

// Keeps one transaction comfortably under the size limit.
export const BATCH_SIZE = 40;

export function keyHashOf(address: string): string {
  const hash = deserializeAddress(address).pubKeyHash;
  if (!hash) throw new Error(`Not a wallet address: ${address}`);
  return hash;
}

/**
 * One entry per transaction; each locks up to BATCH_SIZE recipients with one
 * signature: txBuilder.build(batch, { payer: wallet })
 */
export function campaignBatches(
  campaign: CampaignInput,
  organizerAddress: string,
  walletBalance: Lovelace,
  networkId = 0,
) {
  const failed = validateCampaign(campaign, walletBalance).filter((c) => !c.passed);
  if (failed.length > 0) throw new Error(failed.map((c) => c.message).join(" "));

  const locker = { kind: "key" as const, hash: keyHashOf(organizerAddress) };
  const outputs = campaign.recipients.map((r) => {
    const datum: VestingDatum = {
      beneficiary: { kind: "key", hash: keyHashOf(r.address) },
      locker,
      vesting: [{ policyId: "", assetName: "", total: r.amount }],
      startTime: campaign.startMs,
      endTime: campaign.endMs,
      recoveryTime: campaign.recoveryMs,
    };
    return lockParts({ datum, networkId });
  });

  const batches = [];
  for (let i = 0; i < outputs.length; i += BATCH_SIZE) {
    batches.push(outputs.slice(i, i + BATCH_SIZE).flat());
  }
  return batches;
}

/** validFrom: use slotStart(txBuilder, Date.now() - 30_000). */
export function claimPosition(position: ChainPosition, validFrom: number) {
  return claimParts({ vestingUtxo: position.utxo, datum: position.datum, validFrom });
}

/** Organizer only, after the recovery date. */
export function recoverPosition(position: ChainPosition, validFrom: number) {
  return cancelParts({ vestingUtxo: position.utxo, datum: position.datum, validFrom });
}