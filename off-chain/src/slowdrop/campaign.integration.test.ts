import { existsSync } from "node:fs";
import { config as loadDotenv } from "dotenv";
import { MeshWallet, TxBuilder, YaciProvider } from "@meshsdk/core";
import { slotStart } from "@contracts-library/meshjs";
import { describe, expect, it } from "vitest";

import { resolveNetwork } from "../node.js";
import { campaignBatches, keyHashOf, recoverPosition } from "./campaign.js";
import { findPositions } from "./positions.js";

for (const path of ["../.env", ".env.local", ".env"]) {
  if (existsSync(path)) loadDotenv({ path, override: false });
}
const indexerUrl = (process.env.INDEXER_URL ?? "").trim();
const adminUrl = (process.env.YACI_ADMIN_URL ?? "http://localhost:10000").trim();

async function until<T>(fn: () => Promise<T>, ok: (v: T) => boolean): Promise<T> {
  for (let i = 0; i < 60; i++) {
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

(indexerUrl !== "" ? describe : describe.skip)("campaign on a Yaci devnet", () => {
  it("bulk locks, finds positions, and recovers one", async () => {
    const provider = new YaciProvider(indexerUrl, adminUrl);
    const organizer = await newWallet(provider);
    const other = await newWallet(provider);
    await provider.addressTopup(organizer.address, "10");
    await provider.addressTopup(organizer.address, "1000");
    await until(() => provider.fetchAddressUTxOs(organizer.address), (u) => u.length >= 2);

    const network = await resolveNetwork(
      { network: "preview", networkId: 0, provider: { kind: "yaci", url: indexerUrl, adminUrl }, mnemonic: organizer.words },
      provider,
    );
    const txBuilder = new TxBuilder({ network, provider });

    // Every date is already past, so recovery is allowed straight away.
    const now = Date.now();
    const [batch] = campaignBatches(
      {
        name: "test",
        startMs: now - 180_000,
        endMs: now - 120_000,
        recoveryMs: now - 60_000,
        recipients: [
          { address: organizer.address, amount: 10_000_000n },
          { address: other.address, amount: 20_000_000n },
        ],
      },
      organizer.address,
      1_000_000_000n,
      0,
      0, 
    );
    const lock = await txBuilder.build(batch, { payer: organizer.wallet });
    await organizer.wallet.submitTx(await organizer.wallet.signTx(lock.tx));

    const me = keyHashOf(organizer.address);
    const created = await until(() => findPositions(provider, me, "locker"), (p) => p.length === 2);
    const theirs = created.find((p) => p.beneficiary === keyHashOf(other.address))!;
    expect(theirs.total).toBe(20_000_000n);

    const recover = await txBuilder.build(
      recoverPosition(theirs, slotStart(txBuilder, Date.now() - 30_000)),
      { payer: organizer.wallet },
    );
    await organizer.wallet.submitTx(await organizer.wallet.signTx(recover.tx));

    const left = await until(() => findPositions(provider, me, "locker"), (p) => p.length === 1);
    expect(left[0].total).toBe(10_000_000n);
  }, 180_000);
});