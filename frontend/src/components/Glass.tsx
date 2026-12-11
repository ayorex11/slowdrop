import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";
import { Wallet } from "lucide-react";
import { useWallet } from "@/hooks/useSlowdrop";
import { cn } from "@/lib/utils";
import type { WalletSession } from "@/services/slowdrop";

/** Glass card that pops in (staggered by index) and zooms gently on hover. */
export function GlassCard({ i = 0, className, children, hover = true, ...rest }: { i?: number; className?: string; children: ReactNode; hover?: boolean } & HTMLAttributes<HTMLElement>) {
  return (
    <section {...rest} className={cn("sd-glass sd-enter p-6 sm:p-7", hover && "sd-glass-hover", className)} style={{ "--i": i } as CSSProperties}>
      {children}
    </section>
  );
}

/** Renders children only with a connected wallet; otherwise a friendly prompt. */
export function WalletGate({ children }: { children: (wallet: WalletSession) => ReactNode }) {
  const { data: wallet, isLoading } = useWallet();
  if (isLoading) return null;
  if (!wallet) {
    return (
      <GlassCard className="mx-auto max-w-lg text-center" data-testid="wallet-gate">
        <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl" style={{ background: "rgb(var(--sd-accent-rgb) / 0.2)" }}>
          <Wallet className="h-5 w-5" />
        </div>
        <h1 className="text-2xl font-bold">Connect a wallet to continue</h1>
        <p className="mt-2 text-sm text-sd-muted">Every on-chain action needs your wallet. Pick Lace, Eternl or Vespr on the home screen.</p>
        <Link to="/" className="sd-btn sd-btn-primary mt-6" data-testid="wallet-gate-connect-link">Connect wallet</Link>
      </GlassCard>
    );
  }
  return <>{children(wallet)}</>;
}
