/**
 * Slowdrop chain-action layer.
 *
 * Every on-chain action the UI performs goes through the functions exported here:
 *   connectWallet, createCampaign, listCampaigns(address, role), claim(id), cancel(id)
 * (plus small helpers: detectWallets, getWallet, disconnectWallet).
 *
 * With VITE_USE_MOCKS=true (the default) everything is simulated and persisted in localStorage.
 * To go live, implement the `real*` branches below with MeshJS transaction builders
 * (e.g. BrowserWallet.enable(walletId), MeshTxBuilder + a Blockfrost/Koios provider using
 * VITE_PROVIDER_KEY). Keep the same signatures and return types and the UI needs no changes.
 */
import { env } from "@/lib/env";
import * as chain from "./chain";
import { campaignTotal, findRecipient, recipientUnlocked, recoverable, runChecks } from "@/lib/vesting";

// ---------- types (the UI's contract) ----------
export type WalletId = "lace" | "eternl" | "vespr";
export type ScheduleType = "linear" | "linear_cliff";
export type Role = "organizer" | "recipient";

export interface Asset { unit: string; ticker: string; name: string }
export interface WalletBalance { asset: Asset; amount: number }

export interface WalletSession {
  walletId: WalletId;
  walletName: string;
  address: string;
  network: string;
  balances: WalletBalance[];
}

export interface WalletOption { id: WalletId; name: string; detected: boolean; storeUrl: string }

export interface Recipient { address: string; amount: number; claimed: number }

export interface Campaign {
  recovery?: number; // epoch ms; recipients must claim before this
  id: string;
  name: string;
  organizer: string;
  organizerName: string;
  asset: Asset;
  schedule: ScheduleType;
  start: number; // epoch ms
  end: number;
  cliff: number | null;
  recipients: Recipient[];
  status: "active" | "cancelled";
  createdAt: number;
  cancelledAt: number | null;
  recovered: number;
  txHash: string;
}

export interface CreateCampaignInput {
  recovery?: number; // epoch ms, after end (default: end + 30 days)
  name: string;
  schedule: ScheduleType;
  assetUnit: string;
  start: number;
  end: number;
  cliff: number | null;
  recipients: { address: string; amount: number }[];
  lockAmount: number;
  organizerName?: string;
}

export interface TxResult { txHash: string; amount: number; asset: Asset }

// ---------- constants ----------
export const ADA: Asset = { unit: "lovelace", ticker: "ADA", name: "Cardano" };
export const SNEK: Asset = {
  unit: "279c909f348e533da5808898f87f9a14bb2c3dfbbacccd631d927a3f534e454b",
  ticker: "SNEK",
  name: "Snek (demo token)",
};

const WALLETS: { id: WalletId; name: string; storeUrl: string }[] = [
  { id: "lace", name: "Lace", storeUrl: "https://chromewebstore.google.com/detail/lace/gafhhkghbfjjkeiendhlofajokpaflmk" },
  { id: "eternl", name: "Eternl", storeUrl: "https://chromewebstore.google.com/detail/eternl/kmhcihpebfmpgmihbkipmjlmmioameka" },
  { id: "vespr", name: "Vespr", storeUrl: "https://chromewebstore.google.com/detail/vespr-wallet/bedogdpgdnifilpgeianmmdabklhfkcn" },
];

export const DEMO_ADDRESS =
  "addr_test1qzu9k4mf8w2vd0sx3jn54khce6mua7lqpzry9x8gf2tvdw0s3jn54khce6mua7lq8m2rf5yhh3kdlwq5xj0hrc4s8n6mx7k2";

const K_WALLET = "slowdrop:v1:wallet";
const K_CAMPAIGNS = "slowdrop:v2:campaigns";
const DAY = 86_400_000;

// ---------- storage helpers ----------
function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const BECH32 = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
function randomChars(n: number, alphabet: string) {
  let s = "";
  for (let i = 0; i < n; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return s;
}
const fakeAddress = () => `addr_test1q${randomChars(97, BECH32)}`;
const fakeTxHash = () => randomChars(64, "0123456789abcdef");
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

// ---------- demo seed ----------
function seedCampaigns(): Campaign[] {
  const now = Date.now();
  const base = { status: "active" as const, cancelledAt: null, recovered: 0, createdAt: now - 30 * DAY };
  const span90 = 90 * DAY;
  const span365 = 365 * DAY;
  const orbitLabs = fakeAddress();
  const hydra = fakeAddress();
  return [
    {
      ...base,
      id: "demo-orbit-q4",
      name: "Q4 Creator Rewards",
      organizer: orbitLabs,
      organizerName: "Orbit Labs",
      asset: ADA,
      schedule: "linear",
      // Short 24h window so the demo counter visibly ticks every second (~0.001 ₳/s).
      start: now - 0.47 * DAY,
      end: now + 0.53 * DAY,
      cliff: null,
      recipients: [
        { address: DEMO_ADDRESS, amount: 100, claimed: 20 },
        { address: fakeAddress(), amount: 120, claimed: 0 },
        { address: fakeAddress(), amount: 80, claimed: 10 },
      ],
      txHash: fakeTxHash(),
    },
    {
      ...base,
      id: "demo-hydra-grant",
      name: "Testnet Builder Grant",
      organizer: hydra,
      organizerName: "Hydra Collective",
      asset: SNEK,
      schedule: "linear_cliff",
      start: now - 20 * DAY,
      end: now + 160 * DAY,
      cliff: now - 5 * DAY,
      recipients: [
        { address: DEMO_ADDRESS, amount: 50_000, claimed: 0 },
        { address: fakeAddress(), amount: 25_000, claimed: 0 },
      ],
      txHash: fakeTxHash(),
    },
    {
      ...base,
      id: "demo-own-q4",
      name: "Q4 Creator Rewards",
      organizer: DEMO_ADDRESS,
      organizerName: "You",
      asset: ADA,
      schedule: "linear",
      start: now - 0.47 * span90,
      end: now + 0.53 * span90,
      cliff: null,
      recipients: [
        { address: fakeAddress(), amount: 100, claimed: 0 },
        { address: fakeAddress(), amount: 150, claimed: 0 },
        { address: fakeAddress(), amount: 50, claimed: 0 },
      ],
      txHash: fakeTxHash(),
    },
    {
      ...base,
      id: "demo-own-salaries",
      name: "Monthly salaries",
      organizer: DEMO_ADDRESS,
      organizerName: "You",
      asset: ADA,
      schedule: "linear",
      start: now - 0.12 * span365,
      end: now + 0.88 * span365,
      cliff: null,
      recipients: Array.from({ length: 5 }, () => ({ address: fakeAddress(), amount: 240, claimed: 0 })),
      txHash: fakeTxHash(),
    },
  ];
}

function loadCampaigns(): Campaign[] {
  const existing = read<Campaign[]>(K_CAMPAIGNS);
  if (existing) return existing;
  const seeded = seedCampaigns();
  write(K_CAMPAIGNS, seeded);
  return seeded;
}
const saveCampaigns = (list: Campaign[]) => write(K_CAMPAIGNS, list);

function requireWallet(): WalletSession {
  const w = read<WalletSession>(K_WALLET);
  if (!w) throw new Error("Connect a wallet first.");
  return w;
}

function adjustBalance(w: WalletSession, asset: Asset, delta: number): WalletSession {
  const balances = [...w.balances];
  const i = balances.findIndex((b) => b.asset.unit === asset.unit);
  if (i >= 0) balances[i] = { ...balances[i], amount: Math.max(0, balances[i].amount + delta) };
  else if (delta > 0) balances.push({ asset, amount: delta });
  const next = { ...w, balances };
  write(K_WALLET, next);
  return next;
}

// ---------- public API ----------
type CardanoWindow = Window & { cardano?: Record<string, unknown> };

export function detectWallets(): WalletOption[] {
  const injected = (window as CardanoWindow).cardano ?? {};
  return WALLETS.map((w) => ({
    ...w,
    // Real CIP-30 detection, with demo labels for the mocked preview.
    detected: Boolean(injected[w.id]) || (env.useMocks && w.id !== "vespr"),
  }));
}

export async function getWallet(): Promise<WalletSession | null> {
  if (!env.useMocks) return chain.getWallet();
  return read<WalletSession>(K_WALLET);
}

export async function connectWallet(walletId: WalletId): Promise<WalletSession> {
  if (!env.useMocks) {
    return chain.connectWallet(walletId, WALLETS.find((w) => w.id === walletId)?.name ?? walletId);
  }
  await sleep(700);
  const meta = WALLETS.find((w) => w.id === walletId) ?? WALLETS[0];
  const session: WalletSession = {
    walletId: meta.id,
    walletName: meta.name,
    address: DEMO_ADDRESS,
    network: env.network,
    balances: [
      { asset: ADA, amount: 1240 },
      { asset: SNEK, amount: 250_000 },
    ],
  };
  const prev = read<WalletSession>(K_WALLET);
  // Keep the simulated balance across reconnects.
  write(K_WALLET, prev && prev.address === session.address ? { ...prev, walletId: meta.id, walletName: meta.name } : session);
  loadCampaigns();
  return read<WalletSession>(K_WALLET) as WalletSession;
}

export async function disconnectWallet(): Promise<void> {
  if (!env.useMocks) return chain.disconnectWallet();
  localStorage.removeItem(K_WALLET);
}

export async function listCampaigns(address: string, role: Role): Promise<Campaign[]> {
  if (!env.useMocks) return chain.listCampaigns(address, role);
  await sleep(200);
  const all = loadCampaigns();
  const mine = role === "organizer"
    ? all.filter((c) => c.organizer === address)
    : all.filter((c) => c.recipients.some((r) => r.address === address));
  return mine.sort((a, b) => b.createdAt - a.createdAt);
}

export async function createCampaign(input: CreateCampaignInput): Promise<Campaign> {
  if (!env.useMocks) return chain.createCampaign(input);
  const wallet = requireWallet();
  const balance = wallet.balances.find((b) => b.asset.unit === input.assetUnit);
  if (!balance) throw new Error("That asset is not in your wallet.");
  const checks = runChecks({ ...input, balance: balance.amount, asset: balance.asset });
  const failed = checks.find((c) => !c.passed);
  if (failed) throw new Error(`${failed.label}: ${failed.detail}`);

  await sleep(1200);
  const campaign: Campaign = {
    id: uid(),
    name: input.name.trim(),
    organizer: wallet.address,
    organizerName: input.organizerName?.trim() || "You",
    asset: balance.asset,
    schedule: input.schedule,
    start: input.start,
    end: input.end,
    cliff: input.schedule === "linear_cliff" ? input.cliff : null,
    recipients: input.recipients.map((r) => ({ address: r.address.trim(), amount: r.amount, claimed: 0 })),
    status: "active",
    createdAt: Date.now(),
    cancelledAt: null,
    recovered: 0,
    txHash: fakeTxHash(),
  };
  saveCampaigns([campaign, ...loadCampaigns()]);
  adjustBalance(wallet, balance.asset, -input.lockAmount);
  return campaign;
}

export async function claim(id: string): Promise<TxResult> {
  if (!env.useMocks) return chain.claim(id);
  const wallet = requireWallet();
  const list = loadCampaigns();
  const c = list.find((x) => x.id === id);
  if (!c) throw new Error("Campaign not found.");
  const r = findRecipient(c, wallet.address);
  if (!r) throw new Error("This wallet is not a recipient of this campaign.");
  await sleep(1000);
  const amount = Math.max(0, recipientUnlocked(c, r, Date.now()) - r.claimed);
  if (amount <= 0.0005) throw new Error("Nothing to claim yet.");
  r.claimed += amount;
  saveCampaigns(list);
  adjustBalance(wallet, c.asset, amount);
  return { txHash: fakeTxHash(), amount, asset: c.asset };
}

export async function cancel(id: string): Promise<TxResult> {
  if (!env.useMocks) return chain.cancel(id);
  const wallet = requireWallet();
  const list = loadCampaigns();
  const c = list.find((x) => x.id === id);
  if (!c) throw new Error("Campaign not found.");
  if (c.organizer !== wallet.address) throw new Error("Only the organizer can cancel this campaign.");
  if (c.status === "cancelled") throw new Error("Already cancelled.");
  await sleep(1000);
  const now = Date.now();
  const amount = recoverable(c, now);
  c.status = "cancelled";
  c.cancelledAt = now;
  c.recovered = amount;
  saveCampaigns(list);
  adjustBalance(wallet, c.asset, amount);
  return { txHash: fakeTxHash(), amount, asset: c.asset };
}

/** Dev helper: wipe simulated data so the demo seed comes back. */
export function resetDemoData() {
  localStorage.removeItem(K_CAMPAIGNS);
}

export { campaignTotal };