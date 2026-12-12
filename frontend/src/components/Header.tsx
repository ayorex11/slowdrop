import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { LogOut, Moon, Settings, Sun, Unplug } from "lucide-react";
import { Wordmark } from "@/components/Wordmark";
import { LOGO_URL } from "@/config/brand";
import { useGoToHow, useHowInView } from "@/lib/howItWorks";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useWallet } from "@/hooks/useSlowdrop";
import { useSessionActions } from "@/hooks/useSessionActions";
import { usePrefs } from "@/lib/prefs";
import { env } from "@/lib/env";
import { fmtAmount, shortAddress } from "@/lib/vesting";
import { ADA } from "@/services/slowdrop";
import { useNavigate } from "react-router-dom";

const TABS = [
  { to: "/create", label: "Create" },
  { to: "/receive", label: "Receive" },
  { to: "/manage", label: "Manage" },
];

export function Header() {
  const { data: wallet } = useWallet();
  const { theme, toggleTheme } = usePrefs();
  const { disconnect, logout } = useSessionActions();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const goToHow = useGoToHow();
  const howActive = useHowInView() && pathname === "/";
  const ada = wallet?.balances.find((b) => b.asset.unit === ADA.unit)?.amount ?? 0;

  const [menuOpen, setMenuOpen] = useState(false);

  // Close the mobile menu when the page changes
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Close the mobile menu with the Escape key
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-sd-border backdrop-blur-xl" style={{ background: "var(--sd-header)" }}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2 rounded-xl outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--sd-accent)]" data-testid="brand-home-link">
          <img src={LOGO_URL} alt="" className="h-8 w-auto drop-shadow-[0_0_10px_rgb(var(--sd-accent-rgb)/0.45)]" data-testid="brand-symbol" />
          <Wordmark />
        </Link>

        {/* Desktop tabs: hidden on phones and tablets */}
        <nav className="hidden items-center justify-center gap-1 lg:flex" aria-label="Main">
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to} className="sd-btn sd-tab" data-testid={`nav-tab-${t.label.toLowerCase()}`}>
              {t.label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={goToHow}
            className="sd-btn sd-tab"
            data-active={howActive ? "true" : undefined}
            aria-current={howActive ? "location" : undefined}
            data-testid="nav-tab-how-it-works"
          >
            How it works
          </button>
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="sd-btn sd-btn-icon"
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            data-testid="theme-toggle-button"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {wallet ? (
            <DropdownMenu>
              <DropdownMenuTrigger className="sd-btn sd-pill gap-2.5" data-testid="wallet-pill-button">
                <span className="h-2 w-2 rounded-full bg-sd-success shadow-[0_0_8px_var(--sd-success)]" />
                <span data-testid="wallet-pill-address">{shortAddress(wallet.address)}</span>
                <span className="hidden text-sd-muted sm:inline" data-testid="wallet-pill-balance">{fmtAmount(ada, ADA, 0)}</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8} className="sd-pop w-60 rounded-2xl p-1.5" data-testid="profile-menu">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="px-2.5 py-2">
                    <div className="text-xs text-sd-muted">{wallet.walletName} · <span className="text-sd-accent dark:text-[#8FACFF]">{env.networkLabel}</span></div>
                    <div className="mt-0.5 font-mono text-xs text-sd-text">{shortAddress(wallet.address)}</div>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="cursor-pointer rounded-lg px-2.5 py-2" onClick={() => navigate("/settings")} data-testid="profile-menu-settings">
                  <Settings className="h-4 w-4" /> Account settings
                </DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer rounded-lg px-2.5 py-2" onClick={() => void disconnect()} data-testid="profile-menu-disconnect">
                  <Unplug className="h-4 w-4" /> Disconnect wallet
                </DropdownMenuItem>
                <DropdownMenuItem variant="destructive" className="cursor-pointer rounded-lg px-2.5 py-2" onClick={() => void logout()} data-testid="profile-menu-logout">
                  <LogOut className="h-4 w-4" /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex h-10 items-center gap-2.5 rounded-full border border-sd-border px-4 text-sm backdrop-blur-xl" style={{ background: "var(--sd-surface)" }} data-testid="wallet-pill-status">
              <span className="h-2 w-2 rounded-full bg-sd-muted/70" />
              <span className="font-medium">Not connected</span>
              <span className="hidden text-sd-accent sm:inline dark:text-[#8FACFF]" data-testid="network-badge-preprod">{env.networkLabel}</span>
            </div>
          )}

          {/* Hamburger button: phones and tablets only */}
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="sd-btn sd-btn-icon lg:hidden"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            data-testid="mobile-menu-button"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile dropdown menu */}
      {menuOpen && (
        <nav
          id="mobile-menu"
          aria-label="Mobile"
          className="absolute left-0 right-0 top-full border-b border-sd-border backdrop-blur-xl lg:hidden"
          style={{
  backgroundColor: "rgba(10, 15, 30, 0.98)",
  backdropFilter: "blur(20px)",
  WebkitBackdropFilter: "blur(20px)",
}}
          data-testid="mobile-menu"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 pb-4 pt-2 sm:px-6">
            {TABS.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                onClick={() => setMenuOpen(false)}
                className="sd-btn sd-tab w-full justify-start"
                data-testid={`mobile-nav-${t.label.toLowerCase()}`}
              >
                {t.label}
              </NavLink>
            ))}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                goToHow();
              }}
              className="sd-btn sd-tab w-full justify-start"
              data-active={howActive ? "true" : undefined}
              data-testid="mobile-nav-how-it-works"
            >
              How it works
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}