import { existsSync } from "node:fs";
import { config as loadDotenv } from "dotenv";
import { MeshWallet, TxBuilder, YaciProvider, deserializeAddress } from "@meshsdk/core";
import { claimParts, lockParts, slotStart, vestingScriptAddress, type VestingDatum } from "@contracts-library/meshjs";
import { describe, expect, it } from "vitest";

import { resolveNetwork } from "../node.js";

for (const path of ["../.env", ".env.local", ".env"]) {
  if (existsSync(path)) loadDotenv({ path, override: false });
}
const indexerUrl = (process.env.INDEXER_URL ?? "").trim();
const adminUrl = (process.env.YACI_ADMIN_URL ?? "http://localhost:10000").trim();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function poll<T>(fn: () => Promise<T>, ok: (v: T) => boolean, tries = 90): Promise<T> {
  for (let i = 0; i < tries; i++) {
    const v = await fn();
    if (ok(v)) return v;
    await wait(1000);
  }
  throw new Error("timed out waiting for the devnet");
}

async function confirmed(provider: YaciProvider, txHash: string) {
  return poll(
    async () => { try { return await provider.fetchUTxOs(txHash); } catch { return []; } },
    (u) => u.length > 0,
  );
}

const lovelaceOf = (u: { output: { amount: { unit: string; quantity: string }[] } }) =>
  BigInt(u.output.amount.find((a) => a.unit === "lovelace")!.quantity);

(indexerUrl !== "" ? describe : describe.skip)("claiming near the end on a Yaci devnet", () => {
  it("keeps a 1.5 ADA floor, then releases everything after the end", async () => {
    const provider = new YaciProvider(indexerUrl, adminUrl);
    const brewed = MeshWallet.brew();
    const words = Array.isArray(brewed) ? brewed : String(brewed).split(" ");
    const wallet = new MeshWallet({
      networkId: 0, fetcher: provider, submitter: provider,
      key: { type: "mnemonic", words },
    });
    await wallet.init();
    const address = await wallet.getChangeAddress();
    await provider.addressTopup(address, "10");
    await provider.addressTopup(address, "1000");
    await poll(() => provider.fetchAddressUTxOs(address), (u) => u.length >= 2);

    const network = await resolveNetwork(
      { network: "preview", networkId: 0, provider: { kind: "yaci", url: indexerUrl, adminUrl }, mnemonic: words },
      provider,
    );
    const txBuilder = new TxBuilder({ network, provider });
    const keyHash = deserializeAddress(address).pubKeyHash;
    const scriptAddress = vestingScriptAddress(0);

    const now = Date.now();
    const HOUR = 60 * 60 * 1000;
    const datum: VestingDatum = {
      beneficiary: { kind: "key", hash: keyHash },
      locker: { kind: "key", hash: keyHash },
      vesting: [{ policyId: "", assetName: "", total: 10_000_000n }], // 10 ADA
      startTime: now - HOUR,
      endTime: now + 90_000, // about 2% left unvested
      recoveryTime: now + 2 * HOUR,
    };

    const lock = await txBuilder.build(lockParts({ datum, networkId: 0 }), { payer: wallet });
    const locked = await confirmed(provider, await wallet.submitTx(await wallet.signTx(lock.tx)));
    const vestingUtxo = locked.find((u) => u.output.address === scriptAddress)!;

    // First claim, before the end: the true remainder is far below 1.5 ADA.
    const first = await txBuilder.build(
      claimParts({ vestingUtxo, datum, validFrom: slotStart(txBuilder, Date.now()) }),
      { payer: wallet },
    );
    const afterFirst = await confirmed(provider, await wallet.submitTx(await wallet.signTx(first.tx)));
    const rest = afterFirst.find((u) => u.output.address === scriptAddress);
    expect(rest, "a partial claim must leave a continuation output").toBeDefined();
    expect(lovelaceOf(rest!)).toBe(1_500_000n);

    // Second claim, after the end: fully vested, nothing stays at the script.
    await poll(async () => Date.now(), (t) => t > datum.endTime + 5_000, 200);
    const second = await txBuilder.build(
      claimParts({ vestingUtxo: rest!, datum, validFrom: slotStart(txBuilder, Date.now()) }),
      { payer: wallet },
    );
    const afterSecond = await confirmed(provider, await wallet.submitTx(await wallet.signTx(second.tx)));
    expect(afterSecond.some((u) => u.output.address === scriptAddress)).toBe(false);
  }, 240_000);
});
