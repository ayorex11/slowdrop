// Money is always lovelace (1 ADA = 1_000_000) as bigint. Time is POSIX milliseconds.
export type Lovelace = bigint;

export interface Position {
  id: string; // "<txHash>#<index>"
  beneficiary: string;
  locker: string;
  total: Lovelace;
  remaining: Lovelace; // still locked in the UTxO
  startMs: number;
  endMs: number;
  recoveryMs: number;
  campaignName?: string;
}

export interface Amounts {
  total: Lovelace;
  unlocked: Lovelace; // claimed + claimable
  claimed: Lovelace;
  claimable: Lovelace;
}