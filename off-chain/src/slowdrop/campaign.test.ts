import { describe, expect, it, vi } from "vitest";

// Replace only cancelParts, so recoverPosition's own check is what we test.
vi.mock("@contracts-library/meshjs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@contracts-library/meshjs")>();
  return { ...actual, cancelParts: vi.fn(() => ["cancel-parts"]) };
});

import { BATCH_SIZE, campaignBatches, recoverPosition } from "./campaign";
import type { ChainPosition } from "./positions";

const ADDR =
  "addr_test1qz2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3jcu5d8ps7zex2k2xt3uqxgjqnnj83ws8lhrn648jjxtwq2ytjqp";

describe("recoverPosition", () => {
  const RECOVERY = 1_000_000;
  const position = { recoveryMs: RECOVERY, utxo: {}, datum: {} } as unknown as ChainPosition;

  it("rejects recovery before the recovery date", () => {
    expect(() => recoverPosition(position, RECOVERY - 1)).toThrow(/strictly after/);
  });
  it("rejects recovery exactly at the recovery date", () => {
    expect(() => recoverPosition(position, RECOVERY)).toThrow(
      "Recovery must be strictly after the recovery date",
    );
  });
  it("accepts recovery one millisecond after the recovery date", () => {
    expect(recoverPosition(position, RECOVERY + 1)).toEqual(["cancel-parts"]);
  });
});

describe("campaignBatches", () => {
  const NOW = 0;
  const campaign = (n: number) => ({
    name: "batching",
    startMs: 1_000,
    endMs: 2_000,
    recoveryMs: 3_000,
    recipients: Array.from({ length: n }, () => ({ address: ADDR, amount: 2_000_000n })),
  });
  const BIG = 1_000_000_000_000n;
  const partsPerLock = campaignBatches(campaign(1), ADDR, BIG, 0, NOW)[0].length;

  it("keeps up to BATCH_SIZE recipients in one transaction", () => {
    const batches = campaignBatches(campaign(BATCH_SIZE), ADDR, BIG, 0, NOW);
    expect(batches).toHaveLength(1);
    expect(batches[0]).toHaveLength(BATCH_SIZE * partsPerLock);
  });
  it("splits one recipient over the limit into a second transaction", () => {
    const batches = campaignBatches(campaign(BATCH_SIZE + 1), ADDR, BIG, 0, NOW);
    expect(batches.map((b) => b.length)).toEqual([BATCH_SIZE * partsPerLock, partsPerLock]);
  });
  it("splits 85 recipients into 40, 40 and 5", () => {
    const batches = campaignBatches(campaign(85), ADDR, BIG, 0, NOW);
    expect(batches.map((b) => b.length / partsPerLock)).toEqual([40, 40, 5]);
  });
  it("refuses a campaign whose recovery date has passed", () => {
    expect(() => campaignBatches(campaign(1), ADDR, BIG, 0, 5_000)).toThrow(/future/);
  });
});