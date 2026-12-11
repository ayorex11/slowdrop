import { vestedQuantity } from "@contracts-library/meshjs";
import type { Amounts, Position } from "./types.js";

export function computeAmounts(p: Position, nowMs: number): Amounts {
  const vested = vestedQuantity(p.total, p.startMs, p.endMs, nowMs);
  const claimed = p.total > p.remaining ? p.total - p.remaining : 0n;
  const claimable = vested > claimed ? vested - claimed : 0n;
  return {
    total: p.total,
    unlocked: vested > claimed ? vested : claimed,
    claimed,
    claimable,
  };
}