import type { CampaignInput, CheckResult, Lovelace } from "./types.js";

// Conservative placeholders. We replace them with the library's real minimum
// once the lock builder is in place.
export const MIN_LOCK_LOVELACE: Lovelace = 2_000_000n; // about 2 ADA per vesting UTxO
const FEE_BASE_LOVELACE: Lovelace = 1_000_000n;
const FEE_PER_RECIPIENT_LOVELACE: Lovelace = 200_000n;

// Cheap shape check; the real address parsing happens when we build the transaction.
const ADDRESS = /^addr(_test)?1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]+$/;

export function validateCampaign(c: CampaignInput, walletBalance: Lovelace): CheckResult[] {
  const scheduleOk = c.startMs < c.endMs && c.endMs < c.recoveryMs;

  const total = c.recipients.reduce((sum, r) => sum + r.amount, 0n);
  const needed =
    total + FEE_BASE_LOVELACE + FEE_PER_RECIPIENT_LOVELACE * BigInt(c.recipients.length);
  const fundedOk = c.recipients.length > 0 && walletBalance >= needed;

  const recipientsOk =
    c.recipients.length > 0 &&
    c.recipients.every((r) => ADDRESS.test(r.address) && r.amount >= MIN_LOCK_LOVELACE);

  return [
    {
      id: "schedule",
      passed: scheduleOk,
      message: scheduleOk
        ? undefined
        : "Start must be before End, and the recovery date must be after End.",
    },
    {
      id: "funded",
      passed: fundedOk,
      message: fundedOk ? undefined : "Wallet balance is lower than the total plus fees.",
    },
    {
      id: "noLeftover",
      passed: recipientsOk,
      message: recipientsOk
        ? undefined
        : "Every recipient needs a valid address and at least 2 ADA, so each locked amount is fully protected.",
    },
  ];
}