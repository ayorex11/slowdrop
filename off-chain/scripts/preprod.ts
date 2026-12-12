// End-to-end run on preprod: lock two rewards, claim one, recover the other.
// Run from off-chain/:  npx tsx scripts/preprod.ts
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { MeshWallet, TxBuilder } from "@meshsdk/core";
import { slotStart } from "@contracts-library/meshjs";

import { createProvider, loadEnv } from "../src/node.js";
import { campaignBatches, claimPosition, keyHashOf, recoverPosition } from "../src/slowdrop/campaign.js";
import { findPositions } from "../src/slowdrop/positions.js";

// Create a throwaway wallet on first run. The words go to .env.local, never to the screen.
const SECRETS = ".env.local";
const current = existsSync(SECRETS) ? readFileSync(SECRETS, "utf-8") : "";
if (!/^MNEMONIC=[ \t]*\S/m.test(current)) {
  const brewed = MeshWallet.brew();
  const words = Array.isArray(brewed) ? brewed.join(" ") : String(brewed);
  if (/^MNEMONIC=.*$/m.test(current)) {
    writeFileSync(SECRETS, current.replace(/^MNEMONIC=.*$/m, `MNEMONIC="${words}"`));
  } else {
    appendFileSync(SECRETS, `\nMNEMONIC="${words}"\n`);
  }
  console.log("Created a new test wallet in off-chain/.env.local");
}

process.env.INDEXER_URL = ""; // ignore any local devnet
process.env.CARDANO_NETWORK = "preprod";
const result = loadEnv();
if (!result.ok) throw new Error(`Missing in .env.local: ${result.missing.join(", ")}`);

const provider = createProvider(result.env.provider);
try {
  await provider.get("blocks/latest");
} catch {
  throw new Error("Cannot reach Demeter. Check that DEMETER_API_KEY is your preprod Blockfrost key.");
}

const wallet = new MeshWallet({
  networkId: 0, fetcher: provider, submitter: provider,
  key: { type: "mnemonic", words: result.env.mnemonic },
});
await wallet.init();
const address = await wallet.getChangeAddress();
console.log("Wallet address:", address);

const utxos = await provider.fetchAddressUTxOs(address);
const balance = utxos.reduce(
  (sum, u) => sum + BigInt(u.output.amount.find((a) => a.unit === "lovelace")?.quantity ?? "0"),
  0n,
);
if (balance < 50_000_000n) {
  console.log("Fund this address with preprod test ada, wait a minute, then run again.");
  process.exit(0);
}

const txBuilder = new TxBuilder({ network: "preprod", provider });
const me = keyHashOf(address);
const HOUR = 60 * 60 * 1000;
const now = Date.now();

const rewards = [{ address, amount: 10_000_000n }];
const claimable = { name: "claim", startMs: now - HOUR, endMs: now + HOUR, recoveryMs: now + 2 * HOUR, recipients: rewards };
const expired = { name: "recover", startMs: now - 3 * HOUR, endMs: now - 2 * HOUR, recoveryMs: now - HOUR, recipients: rewards };

async function send(label: string, parts: Parameters<TxBuilder["build"]>[0]) {
  const { tx } = await txBuilder.build(parts, { payer: wallet });
  const hash = await wallet.submitTx(await wallet.signTx(tx));
  console.log(`${label}: https://preprod.cardanoscan.io/transaction/${hash}`);
}

async function waitFor(ok: (found: Awaited<ReturnType<typeof findPositions>>) => boolean) {
  for (let i = 0; i < 60; i++) {
    const found = await findPositions(provider, me, "locker");
    if (ok(found)) return found;
    await new Promise((r) => setTimeout(r, 10_000));
  }
  throw new Error("Timed out waiting for preprod");
}

const [first] = campaignBatches(claimable, address, balance);
const [second] = campaignBatches(expired, address, balance, 0, 0);
await send("Lock", [...first, ...second] as typeof first);

const locked = await waitFor((f) =>
  [claimable.startMs, expired.startMs].every((s) => f.some((p) => p.startMs === s)),
);
const toClaim = locked.find((p) => p.startMs === claimable.startMs)!;
const toRecover = locked.find((p) => p.startMs === expired.startMs)!;

await send("Claim", claimPosition(toClaim, slotStart(txBuilder, Date.now() - 90_000)));
await waitFor((f) => !f.some((p) => p.id === toClaim.id));

await send("Recover", recoverPosition(toRecover, slotStart(txBuilder, Date.now() - 90_000)));
await waitFor((f) => !f.some((p) => p.id === toRecover.id));
console.log("Preprod run complete: lock, claim and recover.");