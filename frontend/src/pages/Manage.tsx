import { useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { GlassCard, WalletGate } from "@/components/Glass";
import { HistoryCard } from "@/components/HistoryCard";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useCampaigns, useNow } from "@/hooks/useSlowdrop";
import { useHistory } from "@/lib/history";
import { campaignTotal, fmtAmount, fmtDateTime, fmtNumber, recoveryOpen, unclaimed, unlockedFraction } from "@/lib/vesting";
import { cancel, type Asset, type Campaign, type WalletSession } from "@/services/slowdrop";

function ManageView({ wallet }: { wallet: WalletSession }) {
  const { data, isLoading, isError } = useCampaigns(wallet.address, "organizer");
  const now = useNow(1000);
  const qc = useQueryClient();
  const [confirming, setConfirming] = useState<Campaign | null>(null);
  const history = useHistory(wallet.address, ["created", "recovered"]);

  const list = isError ? [] : data ?? [];

  const recoverMut = useMutation({
    mutationFn: (id: string) => cancel(id),
    onSuccess: (r) => {
      toast.success(`Recovered ${fmtAmount(r.amount, r.asset)}`, { description: `tx ${r.txHash.slice(0, 10)}…` });
      setConfirming(null);
      void qc.invalidateQueries({ queryKey: ["campaigns"] });
      void qc.invalidateQueries({ queryKey: ["wallet"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Summary per asset over active campaigns.
  const summary = new Map<string, { asset: Asset; locked: number; unlocked: number; recoverable: number }>();
  list.filter((c) => c.status === "active").forEach((c) => {
    const total = campaignTotal(c);
    const s = summary.get(c.asset.unit) ?? { asset: c.asset, locked: 0, unlocked: 0, recoverable: 0 };
    s.locked += unclaimed(c);
    s.unlocked += total * unlockedFraction(c, now);
    s.recoverable += recoveryOpen(c, now) ? unclaimed(c) : 0;
    summary.set(c.asset.unit, s);
  });
  const sums = [...summary.values()];

  const confirmAmount = confirming ? unclaimed(confirming) : 0;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-8">
      <GlassCard i={0} className="min-h-[24rem]" data-testid="organizer-campaign-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Your campaigns</h1>
            <p className="mt-2 text-sm text-sd-muted">Track what is locked, unlocked and claimed.</p>
          </div>
          <Link to="/create" className="sd-btn sd-btn-primary" data-testid="new-campaign-button">New campaign</Link>
        </div>

        <div className="mt-6" data-testid="organizer-campaign-list">
          {isLoading ? <div className="h-20 animate-pulse rounded-xl bg-[var(--sd-track)]" /> : null}
          {!isLoading && list.length === 0 ? (
            <p className="border-t border-sd-border py-8 text-center text-sm text-sd-muted" data-testid="manage-empty">No campaigns yet. Create one to start paying out.</p>
          ) : null}
          {list.map((c, idx) => {
            const total = campaignTotal(c);
            const pct = unlockedFraction(c, now) * 100;
            const left = unclaimed(c);
            const open = recoveryOpen(c, now);
            const canRecover = open && left > 0;
            return (
              <div
                key={c.id}
                className="sd-enter grid grid-cols-1 items-center gap-4 border-t border-sd-border py-5 sm:grid-cols-[1.2fr_1fr_auto]"
                style={{ "--i": idx + 1 } as CSSProperties}
                data-testid={`campaign-row-${c.id}`}
              >
                <div className="min-w-0">
                  <div className="truncate font-heading font-bold" data-testid="campaign-row-name">{c.name}</div>
                  <div className="text-xs text-sd-muted" data-testid="campaign-row-meta">
                    {c.recipients.length} recipient{c.recipients.length === 1 ? "" : "s"} · {fmtAmount(total, c.asset)} locked
                  </div>
                  {c.recovery !== undefined ? (
                    <div className="mt-1 text-xs text-sd-muted" data-testid="campaign-row-recovery">
                      {open
                        ? "Recovery is open. Recipients should claim now."
                        : `Recovery opens after ${fmtDateTime(c.recovery)}. Recipients can claim until then.`}
                    </div>
                  ) : null}
                </div>
                <div>
                  <div className="mb-1.5 text-xs text-sd-muted" data-testid="campaign-row-percent">{fmtNumber(pct, 0)}% unlocked</div>
                  <div className="sd-track h-1.5"><div className="sd-fill" style={{ width: `${pct}%` }} /></div>
                </div>
                {c.status === "cancelled" ? (
                  <span className="sd-badge sd-badge-fail justify-self-start sm:justify-self-end" data-testid="campaign-row-cancelled">
                    Recovered {fmtAmount(c.recovered, c.asset, 0)}
                  </span>
                ) : (
                  <button
                    type="button"
                    className="sd-btn sd-btn-outline justify-self-start sm:justify-self-end"
                    disabled={!canRecover}
                    onClick={() => setConfirming(c)}
                    data-testid="recover-campaign-button"
                  >
                    {left <= 0 ? "Fully claimed" : open ? `Recover ${fmtAmount(left, c.asset, 0)}` : "Recover (locked)"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </GlassCard>

      <HistoryCard i={2} title="Campaign history" entries={history} empty="No campaigns yet. Campaigns you create and recover are listed here." testId="organizer-history" />
      </div>

      <GlassCard i={1} className="min-h-[24rem] lg:col-span-4" data-testid="treasury-summary-panel">
        <h2 className="text-base font-bold">Summary</h2>
        {sums.length === 0 ? <p className="mt-3 border-t border-sd-border pt-3 text-sm text-sd-muted">Nothing locked right now.</p> : null}
        {sums.map((s) => (
          <ul key={s.asset.unit} className="mt-3 text-sm text-sd-muted" data-testid={`summary-${s.asset.ticker.toLowerCase()}`}>
            <li className="border-t border-sd-border py-3" data-testid="summary-locked">Locked in contracts: {fmtAmount(s.locked, s.asset, 0)}</li>
            <li className="border-t border-sd-border py-3" data-testid="summary-unlocked">Unlocked so far: {fmtAmount(s.unlocked, s.asset, 0)}</li>
            <li className="border-t border-sd-border py-3" data-testid="summary-recoverable">Recoverable by you now: {fmtAmount(s.recoverable, s.asset, 0)}</li>
          </ul>
        ))}
      </GlassCard>

      <Dialog open={confirming !== null} onOpenChange={(o) => { if (!o && !recoverMut.isPending) setConfirming(null); }}>
        <DialogContent className="sd-pop rounded-2xl" data-testid="recover-confirm-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl">Recover “{confirming?.name}”?</DialogTitle>
            <DialogDescription className="text-sd-muted">
              You get back {confirming ? fmtAmount(confirmAmount, confirming.asset, 3) : ""}, everything recipients have not claimed yet, including rewards that had already unlocked. This cannot be undone. One transaction is sent per recipient.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 border-0 bg-transparent">
            <DialogClose className="sd-btn sd-btn-outline" disabled={recoverMut.isPending} data-testid="recover-confirm-keep-button">Not now</DialogClose>
            <button
              type="button"
              className="sd-btn sd-btn-primary"
              disabled={recoverMut.isPending}
              onClick={() => confirming && recoverMut.mutate(confirming.id)}
              data-testid="recover-confirm-submit-button"
            >
              {recoverMut.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Recovering…</> : "Recover"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function Manage() {
  return <WalletGate>{(wallet) => <ManageView wallet={wallet} />}</WalletGate>;
}