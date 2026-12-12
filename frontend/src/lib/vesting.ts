import { format } from "date-fns";
import type { Asset, Campaign, Recipient, ScheduleType } from "@/services/slowdrop";

const BECH32 = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const ADDRESS_RE = new RegExp(`^addr_test1[${BECH32}]{50,}$`);

export function isValidAddress(address: string): boolean {
  return ADDRESS_RE.test(address.trim());
}

export function shortAddress(address: string): string {
  if (address.length <= 18) return address;
  return `${address.slice(0, 10)}…${address.slice(-4)}`;
}

/** Fraction unlocked: (now - start) / (end - start), clamped 0..1. Cliff: nothing before the cliff date. Cancelled campaigns freeze at the cancel time. */
export function unlockedFraction(c: Pick<Campaign, "start" | "end" | "cliff" | "schedule" | "cancelledAt">, now: number): number {
  const t = c.cancelledAt ? Math.min(now, c.cancelledAt) : now;
  if (c.schedule === "linear_cliff" && c.cliff !== null && t < c.cliff) return 0;
  if (c.end <= c.start) return t >= c.end ? 1 : 0;
  return Math.min(1, Math.max(0, (t - c.start) / (c.end - c.start)));
}

export function campaignTotal(c: Campaign): number {
  return c.recipients.reduce((s, r) => s + r.amount, 0);
}

export function recipientUnlocked(c: Campaign, r: Recipient, now: number): number {
  return r.amount * unlockedFraction(c, now);
}

export function findRecipient(c: Campaign, address: string): Recipient | undefined {
  return c.recipients.find((r) => r.address === address);
}

/** Everything still unclaimed. Recovery takes all of it, including rewards that have unlocked but were never claimed. */
export function unclaimed(c: Campaign): number {
  return c.recipients.reduce((sum, r) => sum + Math.max(0, r.amount - r.claimed), 0);
}

/** Recovery opens strictly after the recovery date. The 60 s margin covers the clock offset used when the transaction is built. */
export function recoveryOpen(c: Pick<Campaign, "recovery">, now: number): boolean {
  return c.recovery !== undefined && now - 60_000 > c.recovery;
}

export function recoverable(c: Campaign, now: number): number {
  if (c.status === "cancelled") return 0;
  return campaignTotal(c) * (1 - unlockedFraction(c, now));
}

// ---------- formatting ----------
export function fmtNumber(n: number, decimals?: number): string {
  const d = decimals ?? (Number.isInteger(Math.round(n * 1000) / 1000) ? 0 : 3);
  return n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
}

export function fmtAmount(n: number, asset: Asset, decimals?: number): string {
  const num = fmtNumber(n, decimals);
  return asset.ticker === "ADA" ? `${num} ₳` : `${num} ${asset.ticker}`;
}

export function fmtDate(ms: number, pattern = "MMM d, yyyy"): string {
  return format(new Date(ms), pattern);
}

/** Unambiguous date and time in the viewer's local time zone, e.g. "12 Jan 2027, 09:30". */
export function fmtDateTime(ms: number): string {
  return format(new Date(ms), "d MMM yyyy, HH:mm");
}

// ---------- pre-lock checks ----------
export interface DraftRecipient { address: string; amount: number }

export interface CampaignDraft {
  name: string;
  schedule: ScheduleType;
  start: number | null;
  end: number | null;
  cliff: number | null;
  /** epoch ms; null = not picked yet; undefined = not checked (mock mode) */
  recovery?: number | null;
  recipients: DraftRecipient[];
  lockAmount: number;
  balance: number;
  asset: Asset;
}

export type CheckId = "schedule" | "funded" | "leftover";
export interface DraftCheck { id: CheckId; label: string; passed: boolean; detail: string }

export function runChecks(d: CampaignDraft): DraftCheck[] {
  const sum = d.recipients.reduce((s, r) => s + (Number.isFinite(r.amount) ? r.amount : 0), 0);

  let scheduleDetail = "Dates, recipients and amounts look good.";
  let scheduleOk = true;
  const addrs = d.recipients.map((r) => r.address.trim());
  if (!d.name.trim()) { scheduleOk = false; scheduleDetail = "Give the campaign a name."; }
  else if (d.start === null || d.end === null) { scheduleOk = false; scheduleDetail = "Pick a start and an end date."; }
  else if (d.end <= d.start) { scheduleOk = false; scheduleDetail = "The end date must be after the start date."; }
  else if (d.recovery === null) { scheduleOk = false; scheduleDetail = "Pick a recovery date and time."; }
  else if (d.recovery !== undefined && d.recovery <= d.end) { scheduleOk = false; scheduleDetail = "The recovery date must be after the end date."; }
  else if (d.recovery !== undefined && d.recovery <= Date.now()) { scheduleOk = false; scheduleDetail = "The recovery date must be in the future."; }
  else if (d.schedule === "linear_cliff" && (d.cliff === null || d.cliff < d.start || d.cliff > d.end)) {
    scheduleOk = false; scheduleDetail = "The cliff date must sit between start and end.";
  }
  else if (d.recipients.length === 0) { scheduleOk = false; scheduleDetail = "Add at least one recipient."; }
  else if (addrs.some((a) => !isValidAddress(a))) { scheduleOk = false; scheduleDetail = "Every recipient needs a valid preprod address (addr_test1…)."; }
  else if (new Set(addrs).size !== addrs.length) { scheduleOk = false; scheduleDetail = "Each address can only appear once."; }
  else if (d.recipients.some((r) => !(r.amount > 0))) { scheduleOk = false; scheduleDetail = "Every recipient needs an amount above 0."; }
  else if (d.asset.ticker === "ADA" && d.recipients.some((r) => r.amount < 2)) { scheduleOk = false; scheduleDetail = "Every recipient needs at least 2 ₳, the Cardano minimum for a locked output."; }

  // Fees and change buffer used by the off-chain validation: 1 ₳ plus 0.2 ₳ per recipient.
  const buffer = d.asset.ticker === "ADA" ? 1 + 0.2 * d.recipients.length : 0;
  const needed = d.lockAmount + buffer;
  const fundedOk = d.lockAmount > 0 && needed <= d.balance + 1e-9;
  const fundedDetail = d.lockAmount <= 0
    ? "Enter an amount to lock."
    : fundedOk
      ? `Your wallet holds ${fmtAmount(d.balance, d.asset)}.`
      : `You need ${fmtAmount(needed, d.asset)} (amount plus fees) but hold ${fmtAmount(d.balance, d.asset)}.`;

  const diff = d.lockAmount - sum;
  const leftoverOk = d.lockAmount > 0 && Math.abs(diff) < 1e-6;
  const leftoverDetail = leftoverOk
    ? "Recipient amounts add up exactly to the locked amount."
    : diff > 0
      ? `${fmtAmount(diff, d.asset)} would be left over.`
      : `Recipients need ${fmtAmount(-diff, d.asset)} more than is locked.`;

  return [
    { id: "schedule", label: "Schedule is valid", passed: scheduleOk, detail: scheduleDetail },
    { id: "funded", label: "Fully funded", passed: fundedOk, detail: fundedDetail },
    { id: "leftover", label: "No leftover funds", passed: leftoverOk, detail: leftoverDetail },
  ];
}

// ---------- CSV ----------
export interface CsvResult { rows: DraftRecipient[]; skipped: string[] }

export function parseRecipientsCsv(text: string): CsvResult {
  const rows: DraftRecipient[] = [];
  const skipped: string[] = [];
  text.split(/\r?\n/).forEach((raw, idx) => {
    const line = raw.trim();
    if (!line) return;
    const [addrRaw = "", amountRaw = ""] = line.split(/[,;\t]/).map((s) => s.trim().replace(/^"|"$/g, ""));
    if (idx === 0 && /address/i.test(addrRaw)) return; // header row
    const amount = Number(amountRaw);
    if (!isValidAddress(addrRaw)) { skipped.push(`line ${idx + 1}: bad address`); return; }
    if (!(amount > 0)) { skipped.push(`line ${idx + 1}: bad amount`); return; }
    rows.push({ address: addrRaw, amount });
  });
  return { rows, skipped };
}