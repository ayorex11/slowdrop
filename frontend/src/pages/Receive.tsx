import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { GlassCard, WalletGate } from "@/components/Glass";
import { HistoryCard } from "@/components/HistoryCard";
import { useCampaigns, useNow } from "@/hooks/useSlowdrop";
import { useHistory } from "@/lib/history";
import { cn } from "@/lib/utils";
import { findRecipient, fmtAmount, fmtDate, fmtDateTime, fmtNumber, recipientUnlocked, recoveryOpen, unlockedFraction } from "@/lib/vesting";
import { claim, type Campaign, type WalletSession } from "@/services/slowdrop";

function statusOf(c: Campaign, now: number): { label: string; live: boolean } {
  if (c.status === "cancelled") return { label: "Cancelled", live: false };
  if (now < c.start) return { label: "Not started", live: false };
  if (c.schedule === "linear_cliff" && c.cliff !== null && now < c.cliff) return { label: `Cliff ${fmtDate(c.cliff, "MMM d")}`, live: false };
  if (now >= c.end) return { label: "Fully unlocked", live: false };
  return { label: "Live", live: true };
}

function ReceiveMain({ wallet }: { wallet: WalletSession }) {
  const { data: campaigns, isLoading, isError } = useCampaigns(wallet.address, "recipient");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const now = useNow(1000);
  const qc = useQueryClient();

  const list = isError ? [] : campaigns ?? [];
  const c = list.find((x) => x.id === selectedId) ?? list[0];

  const claimMut = useMutation({
    mutationFn: (id: string) => claim(id),
    onSuccess: (r) => {
      toast.success(`Claimed ${fmtAmount(r.amount, r.asset, 3)}`, { description: `tx ${r.txHash.slice(0, 10)}…` });
      void qc.invalidateQueries({ queryKey: ["campaigns"] });
      void qc.invalidateQueries({ queryKey: ["wallet"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) {
    return <GlassCard className="h-72 animate-pulse lg:w-2/3" hover={false} data-testid="receive-loading"><span className="sr-only">Loading</span></GlassCard>;
  }

  if (!c) {
    return (
      <GlassCard className="mx-auto max-w-xl text-center" data-testid="receive-empty">
        <h1 className="text-2xl font-bold">Nothing to receive yet</h1>
        <p className="mt-2 text-sm text-sd-muted">When an organizer adds this wallet to a campaign, it shows up here and starts unlocking.</p>
        <Link to="/create" className="sd-btn sd-btn-outline mt-6" data-testid="receive-empty-create-link">Create your own campaign</Link>
      </GlassCard>
    );
  }

  const r = findRecipient(c, wallet.address)!;
  const unlocked = recipientUnlocked(c, r, now);
  const claimable = Math.max(0, unlocked - r.claimed);
  const pct = unlockedFraction(c, now) * 100;
  const st = statusOf(c, now);

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      <GlassCard i={0} className="lg:col-span-8" data-testid="live-vesting-card">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl" data-testid="receive-campaign-name">{c.name}</h1>
        <p className="mt-2 text-sm text-sd-muted" data-testid="receive-campaign-subtitle">
          From {c.organizerName} · unlocks continuously until {fmtDate(c.end, "MMM d")}
        </p>

        <div className="mt-6 flex items-center gap-2.5 text-sm text-sd-muted">
          Unlocked so far
          <span className={cn("sd-badge", c.status === "cancelled" && "sd-badge-fail")} data-testid="receive-status-badge">
            {st.live ? <span className="sd-live-dot h-1.5 w-1.5 rounded-full bg-sd-success" /> : null}
            {st.label}
          </span>
        </div>
        <div className="mt-1 font-heading text-[clamp(2.75rem,8vw,4.75rem)] font-extrabold leading-none tracking-tight tabular-nums" aria-live="off" data-testid="live-unlocked-counter-display">
          {fmtAmount(unlocked, c.asset, 3)}
        </div>

        <div className="sd-track mt-7" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label="Unlocked share" data-testid="vesting-linear-progress-bar">
          <div className="sd-fill" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-1.5 text-right text-xs text-sd-muted" data-testid="vesting-percent">{fmtNumber(pct, 1)}% unlocked</div>

        <dl className="mt-4 grid grid-cols-3 gap-4">
          <div>
            <dt className="text-xs text-sd-muted">Total</dt>
            <dd className="font-heading text-lg font-bold sm:text-xl" data-testid="metric-total-vested">{fmtAmount(r.amount, c.asset)}</dd>
          </div>
          <div>
            <dt className="text-xs text-sd-muted">Claimed</dt>
            <dd className="font-heading text-lg font-bold sm:text-xl" data-testid="metric-claimed-amount">{fmtAmount(r.claimed, c.asset)}</dd>
          </div>
          <div>
            <dt className="text-xs text-sd-muted">Claimable now</dt>
            <dd className="font-heading text-lg font-bold tabular-nums sm:text-xl" data-testid="metric-claimable-amount">{fmtAmount(claimable, c.asset, 3)}</dd>
          </div>
        </dl>

        <button
          type="button"
          className="sd-btn sd-btn-primary mt-7"
          disabled={claimable <= 0.0005 || claimMut.isPending}
          onClick={() => claimMut.mutate(c.id)}
          data-testid="claim-unlocked-funds-button"
        >
          {claimMut.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Claiming…</> : `Claim ${fmtAmount(claimable, c.asset, 3)}`}
        </button>
        {c.recovery !== undefined ? (
          <p className="mt-3 text-xs text-sd-muted" data-testid="claim-before-note">
            {recoveryOpen(c, now) ? "Recovery is open: claim now." : `Claim before ${fmtDateTime(c.recovery)}.`}
          </p>
        ) : null}
      </GlassCard>

      <div className="space-y-6 lg:col-span-4">
        <GlassCard i={1} data-testid="schedule-panel">
          <h2 className="text-base font-bold">Schedule</h2>
          <ul className="mt-3 text-sm text-sd-muted">
            <li className="border-t border-sd-border py-3" data-testid="schedule-dates">Starts {fmtDate(c.start, "MMM d")}, ends {fmtDate(c.end, "MMM d, yyyy")}</li>
            <li className="border-t border-sd-border py-3">Unlocks continuously, a little every second</li>
            <li className="border-t border-sd-border py-3">
              {c.status === "cancelled" && c.cancelledAt
                ? `Cancelled by the organizer on ${fmtDate(c.cancelledAt, "MMM d")}. You keep everything that had unlocked.`
                : c.recovery !== undefined
                  ? recoveryOpen(c, now)
                    ? "The recovery date has passed. The organizer can now take back anything still unclaimed."
                    : `Claim any time before ${fmtDateTime(c.recovery)}. After that date the organizer can take back anything still unclaimed, including unlocked rewards.`
                  : "Claim any time. Whatever is left keeps unlocking."}
            </li>
          </ul>
        </GlassCard>

        {list.length > 1 ? (
          <GlassCard i={2} data-testid="your-payouts-panel">
            <h2 className="text-base font-bold">Your payouts</h2>
            <div className="mt-3 flex flex-col gap-2">
              {list.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  className="sd-btn sd-tab h-auto justify-between py-2.5 text-left"
                  data-active={x.id === c.id}
                  onClick={() => setSelectedId(x.id)}
                  data-testid={`payout-select-${x.id}`}
                >
                  <span className="truncate">{x.name}</span>
                  <span className="text-xs opacity-80">{x.asset.ticker}</span>
                </button>
              ))}
            </div>
          </GlassCard>
        ) : null}
      </div>
    </div>
  );
}

function ReceiveView({ wallet }: { wallet: WalletSession }) {
  const history = useHistory(wallet.address, ["claimed"]);
  return (
    <div className="space-y-6">
      <ReceiveMain wallet={wallet} />
      <HistoryCard i={3} title="Claim history" entries={history} empty="Nothing claimed yet. Your claims are listed here." testId="claim-history" />
    </div>
  );
}

export default function Receive() {
  return <WalletGate>{(wallet) => <ReceiveView wallet={wallet} />}</WalletGate>;
}