import pathlib, re

def patch(path, pairs):
    p = pathlib.Path(path)
    s = p.read_text()
    for old, new in pairs:
        assert old in s, f"{path}: not found: {old[:70]!r}"
        s = s.replace(old, new, 1)
    p.write_text(s)

# 1) services/slowdrop.ts: route real mode to chain.ts
p = pathlib.Path("frontend/src/services/slowdrop.ts")
s = p.read_text()
pairs = [
    ('import { env } from "@/lib/env";', 'import { env } from "@/lib/env";\nimport * as chain from "./chain";'),
    ('export interface Campaign {', 'export interface Campaign {\n  recovery?: number; // epoch ms; recipients must claim before this'),
    ('export interface CreateCampaignInput {', 'export interface CreateCampaignInput {\n  recovery?: number; // epoch ms, after end (default: end + 30 days)'),
    ('''  if (!env.useMocks) {
    // TODO(chain): const wallet = await BrowserWallet.enable(walletId); read address + balances.
    return notWired("connectWallet");
  }''', '''  if (!env.useMocks) {
    return chain.connectWallet(walletId, WALLETS.find((w) => w.id === walletId)?.name ?? walletId);
  }'''),
    ('export async function getWallet(): Promise<WalletSession | null> {\n',
     'export async function getWallet(): Promise<WalletSession | null> {\n  if (!env.useMocks) return chain.getWallet();\n'),
    ('export async function disconnectWallet(): Promise<void> {\n',
     'export async function disconnectWallet(): Promise<void> {\n  if (!env.useMocks) return chain.disconnectWallet();\n'),
]
for fn, call in [("listCampaigns", "chain.listCampaigns(address, role)"), ("createCampaign", "chain.createCampaign(input)"),
                 ("claim", "chain.claim(id)"), ("cancel", "chain.cancel(id)")]:
    pairs.append((f'if (!env.useMocks) return notWired("{fn}");', f'if (!env.useMocks) return {call};'))
for old, new in pairs:
    assert old in s, f"slowdrop.ts: not found: {old[:70]!r}"
    s = s.replace(old, new, 1)
s = re.sub(r'function notWired\(fn: string\): never \{.*?\n\}\n\n', '', s, count=1, flags=re.S)
assert "notWired" not in s, "notWired still referenced"
p.write_text(s)

# 2) real mode is the default
patch("frontend/src/lib/env.ts", [
    ('e.VITE_USE_MOCKS ?? "true"', 'e.VITE_USE_MOCKS ?? "false"'),
    ("// Mocks are ON unless explicitly turned off, so the app always runs out of the box.",
     "// Real chain mode unless VITE_USE_MOCKS=true (demo mode)."),
])
patch("frontend/.env.example", [("VITE_USE_MOCKS=true", "VITE_USE_MOCKS=false")])
print("patched OK")
