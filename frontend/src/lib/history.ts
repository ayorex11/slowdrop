import { useMemo, useSyncExternalStore } from "react";
import { env } from "@/lib/env";

export type HistoryKind = "created" | "claimed" | "recovered";

export interface HistoryEntry {
  id: string;
  kind: HistoryKind;
  wallet: string; // the connected wallet's address when it happened
  campaignId: string;
  name: string;
  amount: number; // ADA
  recipients?: number;
  txHash: string;
  at: number; // epoch ms
  network: string;
}

// History is not stored on-chain: it is a per-wallet log kept in this browser.
const KEY = "slowdrop:history:v1";
const EVENT = "slowdrop:history";
const MAX = 500;

function parse(raw: string): HistoryEntry[] {
  try {
    const v = JSON.parse(raw || "[]");
    return Array.isArray(v) ? (v as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function addHistory(e: Omit<HistoryEntry, "id" | "at" | "network"> & { at?: number }) {
  try {
    const entry: HistoryEntry = { ...e, id: `${e.kind}:${e.txHash}`, at: e.at ?? Date.now(), network: env.network };
    const seen = new Set<string>();
    const next = [entry, ...parse(localStorage.getItem(KEY) ?? "")].filter((x) => !seen.has(x.id) && seen.add(x.id));
    localStorage.setItem(KEY, JSON.stringify(next.slice(0, MAX)));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    /* history is best effort and must never break a transaction */
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
function snapshot() {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

/** The wallet's history of the given kinds, newest first. Updates as soon as a transaction is logged. */
export function useHistory(wallet: string, kinds: HistoryKind[]): HistoryEntry[] {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "");
  const key = kinds.join(",");
  return useMemo(
    () => parse(raw).filter((e) => e.wallet === wallet && key.split(",").includes(e.kind)).sort((a, b) => b.at - a.at),
    [raw, wallet, key],
  );
}

export function explorerTxUrl(network: string, hash: string) {
  return `https://${network === "mainnet" ? "" : `${network}.`}cardanoscan.io/transaction/${hash}`;
}