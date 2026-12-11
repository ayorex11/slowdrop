/**
 * Optional account layer (profile + saved campaign names). The wallet stays required for every chain action.
 *  - Email sign-in: hosted by Clerk, enabled only when VITE_CLERK_PUBLISHABLE_KEY is set.
 *  - Google: Google Identity Services, enabled only when VITE_GOOGLE_CLIENT_ID is set.
 * With neither key set, every sign-in control is hidden/disabled and the app runs wallet-only.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { ClerkProvider, useClerk, useUser } from "@clerk/clerk-react";
import { authConfigured, env } from "@/lib/env";

export interface AccountUser { email: string; name: string; provider: "email" | "google" }

interface Auth {
  emailEnabled: boolean;
  googleEnabled: boolean;
  emailUser: AccountUser | null;
  googleUser: AccountUser | null;
  account: AccountUser | null; // whichever is signed in
  signInEmail: () => void;
  connectGoogle: () => Promise<void>;
  disconnectGoogle: () => void;
  signOutAll: () => Promise<void>;
}

const AuthCtx = createContext<Auth | null>(null);
const K_GOOGLE = "slowdrop:google-account";

interface ClerkApi { open: () => void; signOut: () => Promise<void> }

function ClerkBridge({ onUser, apiRef }: { onUser: (u: AccountUser | null) => void; apiRef: RefObject<ClerkApi | null> }) {
  const { user, isLoaded } = useUser();
  const clerk = useClerk();
  useEffect(() => {
    apiRef.current = { open: () => clerk.openSignIn(), signOut: () => clerk.signOut() };
  }, [clerk, apiRef]);
  useEffect(() => {
    if (!isLoaded) return;
    onUser(
      user
        ? {
            email: user.primaryEmailAddress?.emailAddress ?? "",
            name: user.fullName || user.firstName || user.primaryEmailAddress?.emailAddress || "Account",
            provider: "email",
          }
        : null,
    );
  }, [user, isLoaded, onUser]);
  return null;
}

// ---- Google Identity Services (loaded only when configured) ----
interface GisTokenResponse { access_token?: string; error?: string }
interface GisWindow extends Window {
  google?: {
    accounts: {
      oauth2: {
        initTokenClient: (cfg: { client_id: string; scope: string; callback: (r: GisTokenResponse) => void }) => {
          requestAccessToken: () => void;
        };
        revoke?: (token: string, cb?: () => void) => void;
      };
    };
  };
}
let gisPromise: Promise<void> | null = null;
function loadGis(): Promise<void> {
  if (gisPromise) return gisPromise;
  gisPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { gisPromise = null; reject(new Error("Could not load Google sign-in.")); };
    document.head.appendChild(s);
  });
  return gisPromise;
}

function readGoogle(): AccountUser | null {
  try {
    const raw = localStorage.getItem(K_GOOGLE);
    return raw ? (JSON.parse(raw) as AccountUser) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [emailUser, setEmailUser] = useState<AccountUser | null>(null);
  const [googleUser, setGoogleUser] = useState<AccountUser | null>(() => (authConfigured.google ? readGoogle() : null));
  const clerkApi = useRef<ClerkApi | null>(null);
  const googleToken = useRef<string | null>(null);

  const connectGoogle = useCallback(async () => {
    if (!authConfigured.google) return;
    await loadGis();
    const gis = (window as GisWindow).google;
    if (!gis) throw new Error("Google sign-in is unavailable.");
    await new Promise<void>((resolve, reject) => {
      const client = gis.accounts.oauth2.initTokenClient({
        client_id: env.googleClientId,
        scope: "openid email profile",
        callback: async (resp) => {
          if (resp.error || !resp.access_token) { reject(new Error(resp.error || "Google sign-in was cancelled.")); return; }
          try {
            googleToken.current = resp.access_token;
            const r = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
              headers: { Authorization: `Bearer ${resp.access_token}` },
            });
            const info = (await r.json()) as { email?: string; name?: string };
            const u: AccountUser = { email: info.email ?? "", name: info.name ?? info.email ?? "Google account", provider: "google" };
            localStorage.setItem(K_GOOGLE, JSON.stringify(u));
            setGoogleUser(u);
            resolve();
          } catch (e) {
            reject(e instanceof Error ? e : new Error("Google sign-in failed."));
          }
        },
      });
      client.requestAccessToken();
    });
  }, []);

  const disconnectGoogle = useCallback(() => {
    const gis = (window as GisWindow).google;
    if (googleToken.current && gis?.accounts.oauth2.revoke) gis.accounts.oauth2.revoke(googleToken.current);
    googleToken.current = null;
    localStorage.removeItem(K_GOOGLE);
    setGoogleUser(null);
  }, []);

  const signOutAll = useCallback(async () => {
    disconnectGoogle();
    if (clerkApi.current && emailUser) await clerkApi.current.signOut();
    setEmailUser(null);
  }, [disconnectGoogle, emailUser]);

  const value = useMemo<Auth>(
    () => ({
      emailEnabled: authConfigured.email,
      googleEnabled: authConfigured.google,
      emailUser,
      googleUser,
      account: emailUser ?? googleUser,
      signInEmail: () => clerkApi.current?.open(),
      connectGoogle,
      disconnectGoogle,
      signOutAll,
    }),
    [emailUser, googleUser, connectGoogle, disconnectGoogle, signOutAll],
  );

  const inner = <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
  if (!authConfigured.email) return inner;
  return (
    <ClerkProvider publishableKey={env.clerkPublishableKey}>
      <ClerkBridge onUser={setEmailUser} apiRef={clerkApi} />
      {inner}
    </ClerkProvider>
  );
}

export function useAuth(): Auth {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
