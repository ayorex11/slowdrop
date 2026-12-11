import { existsSync } from "node:fs";
import { config as loadDotenv } from "dotenv";
import { MeshWallet, TxBuilder, YaciProvider, deserializeAddress } from "@meshsdk/core";
import {
  claimParts,
  lockParts,
  slotStart,
  vestingScriptAddress,
  type VestingDatum,
} from "@contracts-library/meshjs";
import { describe, expect, it } from "vitest";

import { resolveNetwork } from "../node.js";

for (const path of ["../.env", ".env.local", ".env"]) {
  if (existsSync(path)) loadDotenv({ path, override: false });
}

const indexerUrl = (process.env.INDEXER_URL ?? "").trim();
const adminUrl = (process.env.YACI_ADMIN_URL ?? "http://localhost:10000").trim();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function poll<T>(fn: () => Promise<T>, ok: (v: T) => boolean, tries = 60, ms = 1000): Promise<T> {
  let last!: T;
  for (let i = 0; i < tries; i++) {
    last = await fn();
    if (ok(last)) return last;
    await wait(ms);
  }
  throw new Error("timed out waiting for the devnet");
}

async function confirmed(provider: YaciProvider, txHash: string, tries = 60, ms = 1000) {
  for (let i = 0; i < tries; i++) {
    try {
      const utxos = await provider.fetchUTxOs(txHash);
      if (utxos.length > 0) return utxos;
    } catch {
      // not indexed yet
    }
    await wait(ms);
  }
  throw new Error(`tx ${txHash} was not confirmed in time`);
}

type HasLovelace = { output: { amount: { unit: string; quantity: string }[] } };
const lovelaceOf = (u: HasLovelace) =>
  BigInt(u.output.amount.find((a) => a.unit === "lovelace")!.quantity);

(indexerUrl !== "" ? describe : describe.skip)("vesting on a Yaci devnet", () => {
  it("locks 100 ADA, then claims the vested part", async () => {
    const provider = new YaciProvider(indexerUrl, adminUrl);

    // A fresh throwaway wallet, funded by the devnet faucet (amounts are in ADA).
    const brewed = MeshWallet.brew();
    const words = Array.isArray(brewed) ? brewed : String(brewed).split(" ");
    const wallet = new MeshWallet({
      networkId: 0, fetcher: provider, submitter: provider,
      key: { type: "mnemonic", words },
    });
    await wallet.init();
    const address = await wallet.getChangeAddress();
    await provider.addressTopup(address, "10");    // collateral
    await provider.addressTopup(address, "10000"); // funds
    await poll(() => provider.fetchAddressUTxOs(address), (u) => u.length >= 2);

    const network = await resolveNetwork(
      { network: "preview", networkId: 0, provider: { kind: "yaci", url: indexerUrl, adminUrl }, mnemonic: words },
      provider,
    );
    const txBuilder = new TxBuilder({ network, provider });

    // The same wallet is both organizer (locker) and recipient (beneficiary).
    const keyHash = deserializeAddress(address).pubKeyHash;
    const now = Date.now();
    const HOUR = 60 * 60 * 1000;
    const datum: VestingDatum = {
      beneficiary: { kind: "key", hash: keyHash },
      locker: { kind: "key", hash: keyHash },
      vesting: [{ policyId: "", assetName: "", total: 100_000_000n }], // 100 ADA
      startTime: now - HOUR,
      endTime: now + HOUR, // so about half has vested right now
      recoveryTime: now + 2 * HOUR,
    };

    // Lock
    const lock = await txBuilder.build(lockParts({ datum, networkId: 0 }), { payer: wallet });
    const lockHash = await wallet.submitTx(await wallet.signTx(lock.tx));
    const locked = await confirmed(provider, lockHash);
    const scriptAddress = vestingScriptAddress(0);
    const vestingUtxo = locked.find((u) => u.output.address === scriptAddress);
    expect(vestingUtxo, "lock should create a UTxO at the vesting address").toBeDefined();

    // Claim the vested part
    const claim = await txBuilder.build(
      claimParts({ vestingUtxo: vestingUtxo!, datum, validFrom: slotStart(txBuilder, Date.now()) }),
      { payer: wallet },
    );
    const claimHash = await wallet.submitTx(await wallet.signTx(claim.tx));
    const after = await confirmed(provider, claimHash);

    // About half must stay locked at the script.
    const rest = after.find((u) => u.output.address === scriptAddress);
    expect(rest, "a partial claim must leave the remainder locked").toBeDefined();
    expect(lovelaceOf(rest!)).toBeLessThan(100_000_000n);
    expect(lovelaceOf(rest!)).toBeGreaterThan(49_000_000n);
  }, 180_000);
});