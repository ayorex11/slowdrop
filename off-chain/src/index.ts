// Library entry point. Re-exports the framework-agnostic core so the package
// can be imported from a backend or a frontend:
//
//   import { GiftCardContract, getGiftCardValidators } from "slowdrop-off-chain";
//
// Node-only helpers (reading the blueprint from disk, building a wallet from
// environment variables) live behind the "slowdrop-off-chain/node"
// subpath so they never reach a browser bundle.
export * from "./contract.js";
export * from "./slowdrop/campaign.js";
export * from "./slowdrop/positions.js";
export * from "./slowdrop/amounts.js";
export * from "./slowdrop/validate.js";
export * from "./slowdrop/types.js";
