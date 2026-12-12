import { describe, expect, it } from "vitest";
import { computeAmounts } from "./amounts";

const p = {
  id: "x#0", beneficiary: "b", locker: "l",
  total: 100_000_000n, remaining: 100_000_000n,
  startMs: 1000, endMs: 2000, recoveryMs: 3000,
};

describe("computeAmounts", () => {
  it("is zero before the start", () => {
    expect(computeAmounts(p, 500).claimable).toBe(0n);
  });
  it("unlocks half at the midpoint", () => {
    expect(computeAmounts(p, 1500).claimable).toBe(50_000_000n);
  });
  it("subtracts what was already claimed", () => {
    const a = computeAmounts({ ...p, remaining: 70_000_000n }, 1500);
    expect(a.claimed).toBe(30_000_000n);
    expect(a.claimable).toBe(20_000_000n);
  });
  it("releases everything after the end", () => {
    expect(computeAmounts(p, 2500).claimable).toBe(100_000_000n);
  });
  it("does not offer a claim that the minimum-ada floor would swallow", () => {
    // 98% vested, 1.5 ADA still at the script: nothing can be claimed yet
    const a = computeAmounts({ ...p, total: 10_000_000n, remaining: 1_500_000n }, 1980);
    expect(a.claimable).toBe(0n);
  });
});
