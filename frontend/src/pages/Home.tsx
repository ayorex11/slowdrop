import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Mail } from "lucide-react";
import { SiGoogle } from "@icons-pack/react-simple-icons";
import { toast } from "sonner";
import { CardanoConstellation } from "@/components/CardanoConstellation";
import { useWallet, walletKey } from "@/hooks/useSlowdrop";
import { useAuth } from "@/lib/auth";
import { env } from "@/lib/env";
import { connectWallet, detectWallets, type WalletId } from "@/services/slowdrop";
import type { CSSProperties } from "react";

export default function Home() {
  const { data: wallet } = useWallet();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const auth = useAuth();
  const [connecting, setConnecting] = useState<WalletId | null>(null);
  const [wallets] = useState(detectWallets);

  if (wallet) return <Navigate to="/receive" replace />;

  const onConnect = async (id: WalletId) => {
    setConnecting(id);
    try {
      const session = await connectWallet(id);
      qc.setQueryData(walletKey, session);
      toast.success(`${session.walletName} connected`, { description: `${env.networkLabel} test network` });
      navigate("/receive");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not connect wallet");
    } finally {
      setConnecting(null);
    }
  };

  const showSignIn = auth.emailEnabled || auth.googleEnabled;

  return (
    <div className="relative -mt-4 min-h-[calc(100vh-9rem)]">
      <CardanoConstellation />
      <div className="relative z-10 mx-auto flex max-w-xl flex-col items-center pt-[clamp(120px,23vw,205px)] text-center">
        <h1 className="sd-enter font-heading text-[clamp(2rem,5vw,3.25rem)] font-bold leading-[1.05] tracking-tight drop-shadow-[0_2px_18px_rgba(5,11,30,0.6)]" style={{ "--i": 0 } as CSSProperties} data-testid="home-headline">
          Slow, steady payouts on Cardano
        </h1>
        <p className="sd-enter mt-3 text-[15px] text-sd-muted" style={{ "--i": 1 } as CSSProperties} data-testid="home-tagline">
          Lock funds once. Recipients receive them gradually, second by second.
        </p>

        <div className="mt-7 flex w-full max-w-sm flex-col gap-3" data-testid="wallet-connect-list">
          {wallets.map((w, idx) => (
            <button
              key={w.id}
              type="button"
              className="sd-btn sd-wallet sd-enter"
              style={{ "--i": idx + 2 } as CSSProperties}
              disabled={connecting !== null}
              onClick={() => void onConnect(w.id)}
              data-testid={`wallet-connect-${w.id}`}
            >
              <span className="font-heading text-[15px] font-semibold">{w.name}</span>
              <span className="flex items-center gap-2 text-xs font-medium text-sd-muted">
                {connecting === w.id ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {connecting === w.id ? "Connecting…" : w.detected ? "Detected" : "Install"}
              </span>
            </button>
          ))}
        </div>

        {showSignIn ? (
          <div className="sd-enter mt-6 flex flex-wrap items-center justify-center gap-2" style={{ "--i": 6 } as CSSProperties} data-testid="home-signin-options">
            <span className="w-full text-xs text-sd-muted">Optional: sign in to save your profile</span>
            {auth.emailEnabled ? (
              <button type="button" className="sd-btn sd-btn-outline h-10" onClick={auth.signInEmail} data-testid="home-signin-email-button">
                <Mail className="h-4 w-4" /> Email
              </button>
            ) : null}
            {auth.googleEnabled ? (
              <button type="button" className="sd-btn sd-btn-outline h-10" onClick={() => auth.connectGoogle().catch((e: Error) => toast.error(e.message))} data-testid="home-signin-google-button">
                <SiGoogle size={14} /> Google
              </button>
            ) : null}
          </div>
        ) : null}

        <p className="sd-enter mt-6 text-xs text-sd-muted" style={{ "--i": 5 } as CSSProperties} data-testid="home-network-note">
          Running on the Cardano {env.network} test network{env.useMocks ? " · demo mode" : ""}
        </p>
      </div>
    </div>
  );
}
