/**
 * Real (on-chain) implementations behind src/services/slowdrop.ts.
 * Uses the off-chain package (../off-chain) and the user's CIP-30 wallet.
 * Amounts in the UI are ADA numbers; on-chain they are lovelace bigints.
 */
import { BlockfrostProvider, BrowserWallet, TxBuilder } from "@meshsdk/core";
import { slotStart } from "@contracts-library/meshjs";
import {
  campaignBatches,
  claimPosition,
  computeAmounts,
  findPositions,
  keyHashOf,
  recoverPosition,
  type ChainPosition,
} from "slowdrop-off-chain";
import { addHistory } from "@/lib/history";
import { env } from "@/lib/env";
import type { Campaign, CreateCampaignInput, Role, TxResult, WalletId, WalletSession } from "./slowdrop";

const ADA = { unit: "lovelace", ticker: "ADA", name: "Cardano" };
const DAY = 86_400_000;
const NETWORK_ID = env.network === "mainnet" ? 1 : 0;
const K_WALLET_ID = "slowdrop:chain:wallet-id";
const K_META = "slowdrop:chain:meta";

const toLovelace = (ada: number) => BigInt(Math.round(ada * 1_000_000));
const toAda = (lovelace: bigint) => Number(lovelace) / 1_000_000;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---- provider + builder (Demeter's Blockfrost-compatible API; the key is public in the bundle) ----
const provider = new BlockfrostProvider(
  `https://${env.providerKey}.cardano-${env.network}.blockfrost-m1.demeter.run/api/v0`,
);
const txBuilder = new TxBuilder({ network: env.network as "preprod" | "preview" | "mainnet", provider });

// ---- the connected wallet (an object, so it lives in memory) ----
let current: { wallet: BrowserWallet; session: WalletSession } | null = null;

function requireWallet() {
  if (!current) throw new Error("Connect a wallet first.");
  return current;
}

// ---- names and recipient addresses are not on-chain: keep them on this device, keyed by lock tx hash ----
interface Meta { name: string; organizerName: string; createdAt: number; addresses: Record<string, string> }
const readMeta = (): Record<string, Meta> => {
  try { return JSON.parse(localStorage.getItem(K_META) ?? "{}"); } catch { return {}; }
};
const writeMeta = (hash: string, meta: Meta) =>
  localStorage.setItem(K_META, JSON.stringify({ ...readMeta(), [hash]: meta }));

async function confirmed(txHash: string) {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await provider.fetchUTxOs(txHash)).length > 0) return;
    } catch { /* not indexed yet */ }
    await wait(2000);
  }
  throw new Error("The transaction was submitted but is not confirmed yet. Check again in a minute.");
}

/** Turns raw wallet-extension errors into messages a user can act on. */
function friendly(e: unknown): Error {
  const msg = e instanceof Error ? e.message : String(e);
  if (/unauthorized request origin|context invalidated|enable\(\) first/i.test(msg)) {
    current = null;
    return new Error("Your wallet session expired. Refresh the page and reconnect your wallet.");
  }
  if (/declined|user rejected|user cancel/i.test(msg)) {
    return new Error("You declined the signature, so nothing was sent.");
  }
  return e instanceof Error ? e : new Error(msg);
}

async function submit(parts: Parameters<typeof txBuilder.build>[0], wallet: BrowserWallet) {
  let txHash: string;
  try {
    const { tx } = await txBuilder.build(parts, { payer: wallet });
    // partialSign = true: claim and recover spend a script UTxO, and Lace/Eternl reject a full sign for inputs they hold no key for.
    txHash = await wallet.submitTx(await wallet.signTx(tx, true));
  } catch (e) {
    throw friendly(e);
  }
  await confirmed(txHash);
  return txHash;
}

// ---- public API (same names and shapes as the mock) ----
export async function connectWallet(walletId: WalletId, walletName: string): Promise<WalletSession> {
  if (!env.providerKey) throw new Error("VITE_PROVIDER_KEY is not set. Copy frontend/.env.example to frontend/.env.local.");
  const wallet = await BrowserWallet.enable(walletId);
  if ((await wallet.getNetworkId()) !== NETWORK_ID) {
    throw new Error(`Switch your wallet to ${env.networkLabel} and try again.`);
  }
  const session: WalletSession = {
    walletId,
    walletName,
    address: await wallet.getChangeAddress(),
    network: env.network,
    balances: [{ asset: ADA, amount: toAda(BigInt(await wallet.getLovelace())) }],
  };
  current = { wallet, session };
  localStorage.setItem(K_WALLET_ID, JSON.stringify({ walletId, walletName }));
  return session;
}

/** Restores the session after a page reload (the wallet object itself is not storable). */
export async function getWallet(): Promise<WalletSession | null> {
  if (current) return current.session;
  try {
    const saved = JSON.parse(localStorage.getItem(K_WALLET_ID) ?? "null");
    return saved ? await connectWallet(saved.walletId, saved.walletName) : null;
  } catch {
    return null;
  }
}

export async function disconnectWallet(): Promise<void> {
  current = null;
  localStorage.removeItem(K_WALLET_ID);
}

export async function createCampaign(input: CreateCampaignInput): Promise<Campaign> {
  const { wallet, session } = requireWallet();
  const recovery = input.recovery ?? input.end + 30 * DAY;
  const balance = BigInt(await wallet.getLovelace().catch((e: unknown) => { throw friendly(e); }));

  const batches = campaignBatches(
    {
      name: input.name,
      startMs: input.start,
      endMs: input.end,
      recoveryMs: recovery,
      recipients: input.recipients.map((r) => ({ address: r.address.trim(), amount: toLovelace(r.amount) })),
    },
    session.address,
    balance,
    NETWORK_ID,
  ); // throws with the failed checks' messages

  const meta: Meta = {
    name: input.name.trim(),
    organizerName: input.organizerName?.trim() || "You",
    createdAt: Date.now(),
    addresses: Object.fromEntries(input.recipients.map((r) => [keyHashOf(r.address.trim()), r.address.trim()])),
  };

  let firstHash = "";
  for (const batch of batches) {
    const txHash = await submit(batch, wallet); // one signature per batch of up to 40 recipients
    writeMeta(txHash, meta);
    firstHash ||= txHash;
  }

  addHistory({
    kind: "created",
    wallet: session.address,
    campaignId: firstHash,
    name: meta.name,
    amount: input.recipients.reduce((sum, r) => sum + r.amount, 0),
    recipients: input.recipients.length,
    txHash: firstHash,
  });

  return {
    id: firstHash,
    name: meta.name,
    organizer: session.address,
    organizerName: meta.organizerName,
    asset: ADA,
    schedule: "linear",
    start: input.start,
    end: input.end,
    cliff: null,
    recovery,
    recipients: input.recipients.map((r) => ({ address: r.address.trim(), amount: r.amount, claimed: 0 })),
    status: "active",
    createdAt: meta.createdAt,
    cancelledAt: null,
    recovered: 0,
    txHash: firstHash,
  };
}

export async function listCampaigns(address: string, role: Role): Promise<Campaign[]> {
  const me = keyHashOf(address);
  const positions = await findPositions(provider, me, role === "organizer" ? "locker" : "beneficiary", NETWORK_ID);

  const byTx = new Map<string, ChainPosition[]>();
  for (const p of positions) {
    const hash = p.id.split("#")[0];
    byTx.set(hash, [...(byTx.get(hash) ?? []), p]);
  }

  const meta = readMeta();
  return [...byTx.entries()].map(([hash, group]) => {
    const first = group[0];
    const m = meta[hash];
    return {
      id: hash,
      name: m?.name ?? `Campaign ${hash.slice(0, 8)}`,
      organizer: role === "organizer" ? address : first.locker,
      organizerName: role === "organizer" ? (m?.organizerName ?? "You") : `Organizer ${first.locker.slice(0, 6)}…`,
      asset: ADA,
      schedule: "linear" as const,
      start: first.startMs,
      end: first.endMs,
      cliff: null,
      recovery: first.recoveryMs,
      recipients: group.map((p) => ({
        address: role === "recipient" ? address : (m?.addresses[p.beneficiary] ?? `key ${p.beneficiary.slice(0, 10)}…`),
        amount: toAda(p.total),
        claimed: toAda(p.total > p.remaining ? p.total - p.remaining : 0n),
      })),
      status: "active" as const,
      createdAt: m?.createdAt ?? first.startMs,
      cancelledAt: null,
      recovered: 0,
      txHash: hash,
    };
  }).sort((a, b) => b.createdAt - a.createdAt);
}

export async function claim(id: string): Promise<TxResult> {
  const { wallet, session } = requireWallet();
  const mine = (await findPositions(provider, keyHashOf(session.address), "beneficiary", NETWORK_ID))
    .find((p) => p.id.startsWith(`${id}#`));
  if (!mine) throw new Error("Nothing to claim for this wallet in that campaign.");

  const validFrom = slotStart(txBuilder, Date.now() - 30_000);
  const { claimable } = computeAmounts(mine, validFrom);
  if (claimable <= 0n) throw new Error("Nothing to claim yet.");

  const txHash = await submit(claimPosition(mine, validFrom), wallet);
  addHistory({
    kind: "claimed",
    wallet: session.address,
    campaignId: id,
    name: readMeta()[id]?.name ?? `Campaign ${id.slice(0, 8)}`,
    amount: toAda(claimable),
    txHash,
  });
  return { txHash, amount: toAda(claimable), asset: ADA };
}

/** The organizer takes back what is left, only after the recovery date. */
export async function cancel(id: string): Promise<TxResult> {
  const { wallet, session } = requireWallet();
  const mine = (await findPositions(provider, keyHashOf(session.address), "locker", NETWORK_ID))
    .filter((p) => p.id.startsWith(`${id}#`));
  if (mine.length === 0) throw new Error("Nothing left to recover in that campaign.");

  const validFrom = slotStart(txBuilder, Date.now() - 30_000);
  if (validFrom <= mine[0].recoveryMs) {
    throw new Error(`Recovery opens after ${new Date(mine[0].recoveryMs).toLocaleString()}.`);
  }

  let txHash = "";
  let total = 0n;
  try {
    for (const p of mine) { // one transaction per recipient position for now
      txHash = await submit(recoverPosition(p, validFrom), wallet);
      total += p.remaining;
    }
  } finally {
    if (total > 0n) { // log what was recovered even if a later position failed
      addHistory({
        kind: "recovered",
        wallet: session.address,
        campaignId: id,
        name: readMeta()[id]?.name ?? `Campaign ${id.slice(0, 8)}`,
        amount: toAda(total),
        txHash,
      });
    }
  }
  return { txHash, amount: toAda(total), asset: ADA };
}