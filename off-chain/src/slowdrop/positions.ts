import { deserializeDatum, type UTxO } from "@meshsdk/core";
import { vestingScriptAddress, type VestingDatum } from "@contracts-library/meshjs";
import type { Position } from "./types.js";

export interface ChainPosition extends Position {
  utxo: UTxO;
  datum: VestingDatum;
}

/** Returns null for anything that is not an ada-only SlowDrop vesting UTxO. */
export function toPosition(utxo: UTxO): ChainPosition | null {
  try {
    if (!utxo.output.plutusData) return null;
    const d: any = deserializeDatum(utxo.output.plutusData);
    const [ben, lock, assets, start, end, recovery] = d.fields;
    if (assets.list.length !== 1) return null;
    const [policy, name, total] = assets.list[0].fields;
    if (policy.bytes !== "" || name.bytes !== "") return null;
    // Only key (wallet) credentials, which are constructor 0.
    if (Number(ben.constructor) !== 0 || Number(lock.constructor) !== 0) return null;

    const datum: VestingDatum = {
      beneficiary: { kind: "key", hash: ben.fields[0].bytes },
      locker: { kind: "key", hash: lock.fields[0].bytes },
      vesting: [{ policyId: "", assetName: "", total: BigInt(total.int) }],
      startTime: Number(start.int),
      endTime: Number(end.int),
      recoveryTime: Number(recovery.int),
    };
    const lovelace = utxo.output.amount.find((a) => a.unit === "lovelace");
    return {
      id: `${utxo.input.txHash}#${utxo.input.outputIndex}`,
      beneficiary: ben.fields[0].bytes,
      locker: lock.fields[0].bytes,
      total: datum.vesting[0].total,
      remaining: BigInt(lovelace?.quantity ?? "0"),
      startMs: datum.startTime,
      endMs: datum.endTime,
      recoveryMs: datum.recoveryTime,
      utxo,
      datum,
    };
  } catch {
    return null;
  }
}

/** Positions where this key hash is the recipient or the organizer. */
export async function findPositions(
  provider: { fetchAddressUTxOs(address: string): Promise<UTxO[]> },
  keyHash: string,
  role: "beneficiary" | "locker",
  networkId = 0,
): Promise<ChainPosition[]> {
  const utxos = await provider.fetchAddressUTxOs(vestingScriptAddress(networkId));
  return utxos
    .map(toPosition)
    .filter((p): p is ChainPosition => p !== null && p[role] === keyHash);
}