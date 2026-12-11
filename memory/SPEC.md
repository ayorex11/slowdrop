# Slowdrop — SPEC

Frontend-only Cardano linear-vesting app (React + Vite + TS + Tailwind v4 + shadcn) in `frontend/`. No backend is used.

## Data layer
- `frontend/src/services/slowdrop.ts`: connectWallet, disconnectWallet, getWallet, detectWallets, createCampaign, listCampaigns(address, role), claim(id), cancel(id).
- `VITE_USE_MOCKS` (default true) = simulated wallet + chain, persisted in localStorage (`slowdrop:v1:wallet`, `slowdrop:v2:campaigns`). Real mode throws "not wired" (for a teammate to add MeshJS).
- Vesting math + checks + CSV parsing: `frontend/src/lib/vesting.ts`. unlocked = total × clamp((now−start)/(end−start)); cliff: 0 before the cliff date; cancelled campaigns freeze at cancelledAt.

## Seed (created on first wallet connect)
- Demo wallet: `addr_test1qzu9…x7k2`, 1,240 ADA + 250,000 SNEK (all 3 wallets connect this same demo address).
- Recipient side: "Q4 Creator Rewards" from Orbit Labs (100 ₳, 20 claimed, 24h window at ~47%); "Testnet Builder Grant" (SNEK, cliff passed).
- Organizer side: "Q4 Creator Rewards" (3 recipients, 300 ₳, 47%), "Monthly salaries" (5 × 240 ₳, 12%).

## Routes
`/` connect (redirects to /receive when connected), `/create`, `/receive`, `/manage` (wallet-gated), `/settings` (Profile / Connected accounts / Preferences + Danger area).

## Auth (optional)
Email via Clerk (`VITE_CLERK_PUBLISHABLE_KEY`), Google via GIS (`VITE_GOOGLE_CLIENT_ID`). Neither is set → controls hidden on Home, "Not configured" in Settings. No test credentials.

## Prefs
Theme (`slowdrop:theme`) and reduce motion (`slowdrop:reduce-motion`) → `html.dark` / `html.rm`.
