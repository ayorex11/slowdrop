import { describe, expect, it } from "vitest";
import { vestedQuantity, vestingScriptAddress } from "@contracts-library/meshjs";

describe("contracts-library is wired in", () => {
  it("computes the vesting schedule", () => {
    expect(vestedQuantity(100n, 0, 100, 50)).toBe(50n);
  });

  it("derives a testnet address for the vesting script", () => {
    expect(vestingScriptAddress(0)).toMatch(/^addr_test/);
  });
});