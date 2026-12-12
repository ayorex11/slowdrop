import { existsSync } from "node:fs";
import { config as loadDotenv } from "dotenv";
import { MeshWallet, TxBuilder, YaciProvider } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { resolveNetwork } from "../node.js";
import { BATCH_SIZE, campaignBatches, keyHashOf } from "./campaign.js";
import { findPositions } from "./positions.js";

for (const path of ["../.env", ".env.local", ".env"]) {
  if (existsSync(path)) loadDotenv({ path, override: false });
}
const indexerUrl = (process.env.INDEXER_URL ?? "").trim();
const adminUrl = (process.env.YACI_ADMIN_URL ?? "http://localhost:10000").trim();

// The ledger's maximum transaction size on preprod and mainnet.
const MAX_TX_BYTES = 16_384;
const HOUR = 60 * 60 * 1000;

async function until<T>(fn: () => Promise<T>, ok: (v: T) => boolean): Promise<T> {
  for (let i = 0; i < 90; i++) {
    const value = await fn();
    if (ok(value)) return value;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("timed out waiting for the devnet");
}

async function newWallet(provider: YaciProvider) {
  const brewed = MeshWallet.brew();
  const words = Array.isArray(brewed) ? brewed : String(brewed).split(" ");
  const wallet = new MeshWallet({
    networkId: 0, fetcher: provider, submitter: provider,
    key: { type: "mnemonic", words },
  });
  await wallet.init();
  return { wallet, words, address: await wallet.getChangeAddress() };
}

(indexerUrl !== "" ? describe : describe.skip)("a full batch on a Yaci devnet", () => {
  it(`locks ${BATCH_SIZE} recipients in one transaction`, async () => {
    const provider = new YaciProvider(indexerUrl, adminUrl);
    const organizer = await newWallet(provider);
    await provider.addressTopup(organizer.address, "10");
    await provider.addressTopup(organizer.address, "2000");
    await until(() => provider.fetchAddressUTxOs(organizer.address), (u) => u.length >= 2);

    // Distinct recipients, so every position can be told apart.
    const recipients = [];
    for (let i = 0; i < BATCH_SIZE; i++) recipients.push(await newWallet(provider));

    const network = await resolveNetwork(
      { network: "preview", networkId: 0, provider: { kind: "yaci", url: indexerUrl, adminUrl }, mnemonic: organizer.words },
      provider,
    );
    const txBuilder = new TxBuilder({ network, provider });

    // Real future dates, so this goes through the same checks as production.
    const now = Date.now();
    const campaign = {
      name: "bulk",
      startMs: now + HOUR,
      endMs: now + 2 * HOUR,
      recoveryMs: now + 3 * HOUR,
      recipients: recipients.map((r) => ({ address: r.address, amount: 10_000_000n })),
    };

    const batches = campaignBatches(campaign, organizer.address, 2_000_000_000n);
    expect(batches).toHaveLength(1);

    const lock = await txBuilder.build(batches[0], { payer: organizer.wallet });
    const bytes = lock.tx.length / 2;
    console.log(`Lock transaction with ${BATCH_SIZE} recipients: ${bytes} of ${MAX_TX_BYTES} bytes`);
    expect(bytes).toBeLessThan(MAX_TX_BYTES);
    await organizer.wallet.submitTx(await organizer.wallet.signTx(lock.tx));

    const me = keyHashOf(organizer.address);
    const found = await until(() => findPositions(provider, me, "locker"), (p) => p.length === BATCH_SIZE);

    const expected = new Set(recipients.map((r) => keyHashOf(r.address)));
    expect(new Set(found.map((p) => p.beneficiary))).toEqual(expected);
    expect(found.every((p) => p.total === 10_000_000n)).toBe(true);
  }, 300_000);
});
