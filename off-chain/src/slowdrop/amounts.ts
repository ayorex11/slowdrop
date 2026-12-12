import { vestedQuantity } from "@contracts-library/meshjs";
import type { Amounts, Position } from "./types.js";

// The library never leaves less than this at the script while anything is still locked.
export const MIN_CONTINUATION: bigint = 1_500_000n;

export function computeAmounts(p: Position, nowMs: number): Amounts {
  const vested = vestedQuantity(p.total, p.startMs, p.endMs, nowMs);
  const claimed = p.total > p.remaining ? p.total - p.remaining : 0n;
  let claimable: bigint;
  if (vested >= p.total) {
    claimable = p.remaining; // fully vested: the whole UTxO can go
  } else {
    const mustStay = p.total - vested > MIN_CONTINUATION ? p.total - vested : MIN_CONTINUATION;
    claimable = p.remaining > mustStay ? p.remaining - mustStay : 0n;
  }
  return {
    total: p.total,
    unlocked: vested > claimed ? vested : claimed,
    claimed,
    claimable,
  };
}
