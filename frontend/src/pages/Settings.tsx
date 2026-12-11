import { useState, type CSSProperties, type ReactNode } from "react";
import { Check, Copy, Link2, LogOut, Mail, Moon, SlidersHorizontal, Sun, Unplug, User } from "lucide-react";
import { SiGoogle } from "@icons-pack/react-simple-icons";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { useWallet, readDisplayName, saveDisplayName } from "@/hooks/useSlowdrop";
import { useSessionActions } from "@/hooks/useSessionActions";
import { useAuth } from "@/lib/auth";
import { env } from "@/lib/env";
import { usePrefs } from "@/lib/prefs";
import { cn } from "@/lib/utils";
import { shortAddress } from "@/lib/vesting";

type Tab = "profile" | "accounts" | "preferences";
const TABS: { id: Tab; label: string; icon: typeof User }[] = [
  { id: "profile", label: "Profile", icon: User },
  { id: "accounts", label: "Connected accounts", icon: Link2 },
  { id: "preferences", label: "Preferences", icon: SlidersHorizontal },
];

function ProfileTab() {
  const { data: wallet } = useWallet();
  const auth = useAuth();
  const key = auth.account?.email || wallet?.address || "local";
  const [name, setName] = useState(() => readDisplayName(key));
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!wallet) return;
    try {
      await navigator.clipboard.writeText(wallet.address);
      setCopied(true);
      toast.success("Address copied");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy. Select the address and copy it manually.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Profile</h2>
        <p className="mt-1 text-sm text-sd-muted">Your display name is saved in this browser{auth.account ? " for your account" : ""}.</p>
      </div>
      <div>
        <span className="sd-label">Wallet address</span>
        {wallet ? (
          <div className="flex flex-wrap items-center gap-2">
            <code className="sd-input flex h-11 flex-1 items-center truncate font-mono text-xs" title={wallet.address} data-testid="settings-wallet-address">{shortAddress(wallet.address)}</code>
            <button type="button" className="sd-btn sd-btn-outline" onClick={() => void copy()} data-testid="settings-copy-address-button">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
            </button>
            <span className="sd-badge" data-testid="settings-network-badge">{env.networkLabel}</span>
          </div>
        ) : (
          <p className="text-sm text-sd-muted" data-testid="settings-no-wallet">No wallet connected.</p>
        )}
      </div>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => { e.preventDefault(); saveDisplayName(key, name); toast.success("Profile saved"); }}
      >
        <label className="block min-w-60 flex-1">
          <span className="sd-label">Display name</span>
          <input className="sd-input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="e.g. Orbit Labs" data-testid="settings-display-name-input" />
        </label>
        <button type="submit" className="sd-btn sd-btn-primary" data-testid="settings-save-profile-button">Save</button>
      </form>
    </div>
  );
}

function AccountRow({ icon, title, children, testId }: { icon: ReactNode; title: string; children: ReactNode; testId: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sd-border py-4" data-testid={testId}>
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: "rgb(var(--sd-accent-rgb) / 0.16)" }}>{icon}</span>
        <span className="font-medium">{title}</span>
      </div>
      <div className="flex items-center gap-2 text-sm">{children}</div>
    </div>
  );
}

function AccountsTab() {
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  const google = async () => {
    setBusy(true);
    try { await auth.connectGoogle(); toast.success("Google connected"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Google sign-in failed"); }
    finally { setBusy(false); }
  };
  return (
    <div>
      <h2 className="text-xl font-bold">Connected accounts</h2>
      <p className="mt-1 mb-4 text-sm text-sd-muted">Optional. Accounts save your profile; your wallet still signs every on-chain action.</p>
      <AccountRow icon={<Mail className="h-4 w-4" />} title="Email" testId="settings-account-email">
        {!auth.emailEnabled ? (
          <button type="button" className="sd-btn sd-btn-outline" disabled data-testid="settings-email-not-configured">Not configured</button>
        ) : auth.emailUser ? (
          <>
            <span className="text-sd-muted" data-testid="settings-email-connected">Signed in as {auth.emailUser.email}</span>
            <button type="button" className="sd-btn sd-btn-outline h-9" onClick={() => void auth.signOutAll()} data-testid="settings-email-signout-button">Sign out</button>
          </>
        ) : (
          <button type="button" className="sd-btn sd-btn-primary" onClick={auth.signInEmail} data-testid="settings-email-signin-button">Sign in with email</button>
        )}
      </AccountRow>
      <AccountRow icon={<SiGoogle size={15} />} title="Google" testId="settings-account-google">
        {!auth.googleEnabled ? (
          <button type="button" className="sd-btn sd-btn-outline" disabled data-testid="settings-google-not-configured">Not configured</button>
        ) : auth.googleUser ? (
          <>
            <span className="text-sd-muted" data-testid="settings-google-connected">Connected as {auth.googleUser.email}</span>
            <button type="button" className="sd-btn sd-btn-outline h-9" onClick={auth.disconnectGoogle} data-testid="settings-google-disconnect-button">Disconnect</button>
          </>
        ) : (
          <button type="button" className="sd-btn sd-btn-primary" disabled={busy} onClick={() => void google()} data-testid="settings-google-connect-button">Connect Google</button>
        )}
      </AccountRow>
    </div>
  );
}

function PreferencesTab() {
  const { theme, setTheme, reduceMotion, setReduceMotion, motionOff } = usePrefs();
  return (
    <div>
      <h2 className="text-xl font-bold">Preferences</h2>
      <p className="mt-1 mb-4 text-sm text-sd-muted">Saved in this browser.</p>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sd-border py-4">
        <div>
          <div className="font-medium">Theme</div>
          <div className="text-sm text-sd-muted">Cobalt dark or bright light.</div>
        </div>
        <div className="flex gap-1 rounded-xl border border-sd-border p-1">
          <button type="button" className="sd-btn sd-tab" data-active={theme === "dark"} onClick={() => setTheme("dark")} data-testid="settings-theme-dark-button"><Moon className="h-4 w-4" /> Dark</button>
          <button type="button" className="sd-btn sd-tab" data-active={theme === "light"} onClick={() => setTheme("light")} data-testid="settings-theme-light-button"><Sun className="h-4 w-4" /> Light</button>
        </div>
      </div>
      <label className="flex cursor-pointer flex-wrap items-center justify-between gap-3 border-t border-sd-border py-4" htmlFor="rm-toggle">
        <div>
          <div className="font-medium">Reduce motion</div>
          <div className="text-sm text-sd-muted">
            Turns off drifting, zooming and sweeps.{motionOff && !reduceMotion ? " Your system setting already reduces motion." : ""}
          </div>
        </div>
        <Checkbox id="rm-toggle" checked={reduceMotion} onCheckedChange={(v) => setReduceMotion(Boolean(v))} className="h-5 w-5" data-testid="settings-reduce-motion-toggle" />
      </label>
    </div>
  );
}

export default function Settings() {
  const [tab, setTab] = useState<Tab>("profile");
  const { data: wallet } = useWallet();
  const { disconnect, logout } = useSessionActions();

  return (
    <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-12">
      <aside className="sd-glass sd-enter p-3 md:col-span-4 lg:col-span-3" style={{ "--i": 0 } as CSSProperties} data-testid="settings-sidebar">
        <div className="px-3 pt-2 pb-3">
          <h1 className="text-lg font-bold">Account settings</h1>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Settings sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className="sd-btn sd-tab h-11 justify-start"
              data-active={tab === t.id}
              onClick={() => setTab(t.id)}
              data-testid={`settings-tab-${t.id}`}
            >
              <t.icon className="h-4 w-4" /> {t.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="space-y-6 md:col-span-8 lg:col-span-9">
        <section key={tab} className="sd-glass sd-enter p-6 sm:p-8" style={{ "--i": 1 } as CSSProperties} data-testid={`settings-panel-${tab}`}>
          {tab === "profile" ? <ProfileTab /> : tab === "accounts" ? <AccountsTab /> : <PreferencesTab />}
        </section>

        <section className={cn("sd-glass sd-enter p-6 sm:p-8")} style={{ "--i": 2, borderColor: "rgb(255 107 107 / 0.35)" } as CSSProperties} data-testid="settings-danger-area">
          <h2 className="text-lg font-bold">Danger area</h2>
          <p className="mt-1 text-sm text-sd-muted">Disconnecting keeps any sign-in. Logging out ends the sign-in and disconnects the wallet.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="sd-btn sd-btn-outline" disabled={!wallet} onClick={() => void disconnect()} data-testid="settings-disconnect-wallet-button">
              <Unplug className="h-4 w-4" /> Disconnect wallet
            </button>
            <button type="button" className="sd-btn sd-btn-outline text-sd-danger" onClick={() => void logout()} data-testid="settings-logout-button">
              <LogOut className="h-4 w-4" /> Log out
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
