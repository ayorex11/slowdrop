import { ExternalLink } from "lucide-react";
import { GlassCard } from "@/components/Glass";
import { explorerTxUrl, type HistoryEntry, type HistoryKind } from "@/lib/history";
import { fmtAmount, fmtDateTime, fmtNumber } from "@/lib/vesting";
import { ADA } from "@/services/slowdrop";

const LABEL: Record<HistoryKind, string> = { created: "Created", claimed: "Claimed", recovered: "Recovered" };

export function HistoryCard({ i, title, entries, empty, testId }: { i: number; title: string; entries: HistoryEntry[]; empty: string; testId: string }) {
  return (
    <GlassCard i={i} hover={false} data-testid={testId}>
      <h2 className="text-base font-bold">{title}</h2>
      {entries.length === 0 ? (
        <p className="mt-3 border-t border-sd-border pt-4 text-sm text-sd-muted" data-testid={`${testId}-empty`}>{empty}</p>
      ) : (
        <ul className="mt-3 max-h-96 overflow-y-auto" data-testid={`${testId}-list`}>
          {entries.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-4 border-t border-sd-border py-3 text-sm" data-testid={`${testId}-row`}>
              <div className="min-w-0">
                <div className="truncate font-heading font-bold">
                  {LABEL[e.kind]} · {e.name}
                </div>
                <div className="text-xs text-sd-muted">
                  {e.kind === "claimed" ? "+" : ""}
                  {fmtAmount(e.amount, ADA, 2)}
                  {e.kind === "created" && e.recipients ? ` · ${fmtNumber(e.recipients, 0)} recipient${e.recipients === 1 ? "" : "s"}` : ""}
                  {" · "}
                  {fmtDateTime(e.at)}
                </div>
              </div>
              <a
                href={explorerTxUrl(e.network, e.txHash)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 text-xs text-sd-muted underline-offset-2 hover:underline"
              >
                View tx <ExternalLink className="h-3 w-3" />
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] text-sd-muted">Saved in this browser for this wallet.</p>
    </GlassCard>
  );
}