import { describe, expect, it } from "vitest";
import { validateCampaign } from "./validate";

const ADDR =
  "addr_test1qz2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3jcu5d8ps7zex2k2xt3uqxgjqnnj83ws8lhrn648jjxtwq2ytjqp";

const good = {
  name: "Q4 Creator Rewards",
  startMs: 1_000,
  endMs: 2_000,
  recoveryMs: 3_000,
  recipients: [
    { address: ADDR, amount: 100_000_000n },
    { address: ADDR, amount: 50_000_000n },
  ],
};
const BALANCE = 1_000_000_000n;
const NOW = 0; // fixed clock; the dates in `good` are small numbers

const passed = (c: typeof good, bal = BALANCE, now = NOW) =>
  Object.fromEntries(validateCampaign(c, bal, now).map((r) => [r.id, r.passed]));

describe("validateCampaign", () => {
  it("passes a good campaign", () => {
    expect(passed(good)).toEqual({ schedule: true, funded: true, noLeftover: true });
  });
  it("fails when End is before Start", () => {
    expect(passed({ ...good, endMs: 500 }).schedule).toBe(false);
  });
  it("fails when recovery equals End", () => {
    expect(passed({ ...good, recoveryMs: 2_000 }).schedule).toBe(false);
  });
  it("fails when the wallet cannot cover the total plus fees", () => {
    expect(passed(good, 150_000_000n).funded).toBe(false);
  });
  it("fails when an amount is too small to lock", () => {
    const small = { ...good, recipients: [{ address: ADDR, amount: 1_000n }] };
    expect(passed(small).noLeftover).toBe(false);
  });
  it("fails on a malformed address", () => {
    const bad = { ...good, recipients: [{ address: "not-an-address", amount: 100_000_000n }] };
    expect(passed(bad).noLeftover).toBe(false);
  });
  it("fails when the recovery date is in the past", () => {
    expect(passed(good, BALANCE, 5_000).schedule).toBe(false);
  });
  it("fails when the recovery date is exactly now", () => {
    expect(passed(good, BALANCE, 3_000).schedule).toBe(false);
  });
  it("passes when the recovery date is one millisecond in the future", () => {
    expect(passed(good, BALANCE, 2_999).schedule).toBe(true);
  });
  it("uses the real clock by default", () => {
    const stale = validateCampaign(good, BALANCE); // dates are in 1970
    expect(stale.find((r) => r.id === "schedule")?.passed).toBe(false);
  });
});