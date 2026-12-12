import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addDays, format, startOfMinute } from "date-fns";
import { Loader2, Plus, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { GlassCard, WalletGate } from "@/components/Glass";
import { readDisplayName } from "@/hooks/useSlowdrop";
import { cn } from "@/lib/utils";
import { fmtAmount, fmtNumber, isValidAddress, parseRecipientsCsv, runChecks } from "@/lib/vesting";
import { createCampaign, type WalletSession } from "@/services/slowdrop";

interface Row { key: string; address: string; amount: string }
let rowSeq = 0;
const newRow = (address = "", amount = ""): Row => ({ key: `r${++rowSeq}`, address, amount });

const toInput = (ms: number | undefined) => (ms === undefined ? "" : format(new Date(ms), "yyyy-MM-dd'T'HH:mm"));

function DateTimeField({ label, value, onChange, testId }: { label: string; value: number | undefined; onChange: (ms: number | undefined) => void; testId: string }) {
  return (
    <label className="block">
      <span className="sd-label">{label}</span>
      <input
        type="datetime-local"
        className="sd-input dark:[color-scheme:dark]"
        value={toInput(value)}
        onChange={(e) => {
          const t = e.target.value ? new Date(e.target.value).getTime() : NaN;
          onChange(Number.isFinite(t) ? t : undefined);
        }}
        data-testid={testId}
      />
    </label>
  );
}

function CreateForm({ wallet }: { wallet: WalletSession }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const assetUnit = wallet.balances[0]?.asset.unit ?? "lovelace";
  const [start, setStart] = useState<number | undefined>(() => startOfMinute(new Date()).getTime());
  const [end, setEnd] = useState<number | undefined>(() => addDays(startOfMinute(new Date()), 30).getTime());
  const [recovery, setRecovery] = useState<number | undefined>(() => addDays(startOfMinute(new Date()), 60).getTime());
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [rows, setRows] = useState<Row[]>(() => [newRow()]);
  const [lockInput, setLockInput] = useState<string | null>(null); // null = follow recipients total

  const balance = wallet.balances.find((b) => b.asset.unit === assetUnit) ?? wallet.balances[0];
  const asset = balance.asset;
  const parsed = rows.map((r) => ({ address: r.address.trim(), amount: Number(r.amount) }));
  const total = parsed.reduce((s, r) => s + (Number.isFinite(r.amount) && r.amount > 0 ? r.amount : 0), 0);
  const lockAmount = lockInput === null ? total : Number(lockInput) || 0;

  const checks = useMemo(
    () =>
      runChecks({
        name,
        schedule: "linear",
        start: start ?? null,
        end: end ?? null,
        cliff: null,
        recovery: recovery ?? null,
        recipients: parsed,
        lockAmount,
        balance: balance.amount,
        asset,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [name, start, end, recovery, rows, lockAmount, balance.amount, asset],
  );
  const allPassed = checks.every((c) => c.passed);

  const lock = useMutation({
    mutationFn: () =>
      createCampaign({
        name,
        schedule: "linear",
        assetUnit,
        start: start!,
        end: end!,
        cliff: null,
        recovery: recovery!,
        recipients: parsed,
        lockAmount,
        organizerName: readDisplayName(wallet.address) || undefined,
      }),
    onSuccess: (c) => {
      toast.success(`Locked ${fmtAmount(lockAmount, asset)}`, { description: `${c.name} · tx ${c.txHash.slice(0, 10)}…` });
      void qc.invalidateQueries({ queryKey: ["wallet"] });
      void qc.invalidateQueries({ queryKey: ["campaigns"] });
      navigate("/manage");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateRow = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const removeRow = (key: string) => setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.key !== key) : [newRow()]));

  const onCsv = async (file: File) => {
    const { rows: got, skipped } = parseRecipientsCsv(await file.text());
    if (got.length) {
      setRows((rs) => [...rs.filter((r) => r.address.trim() || r.amount.trim()), ...got.map((g) => newRow(g.address, String(g.amount)))]);
      toast.success(`Added ${got.length} recipient${got.length === 1 ? "" : "s"} from CSV`);
    }
    if (skipped.length) toast.warning(`${skipped.length} row${skipped.length === 1 ? "" : "s"} skipped`, { description: skipped.slice(0, 4).join(", ") });
    if (!got.length && !skipped.length) toast.error("That CSV looks empty. Use one address,amount per line.");
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      <GlassCard i={0} className="lg:col-span-8" data-testid="create-campaign-card">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Create a campaign</h1>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="sd-label">Campaign name</span>
            <input className="sd-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Q4 Creator Rewards" maxLength={80} data-testid="campaign-name-input" />
          </label>
          <div>
            <span className="sd-label">Asset and schedule</span>
            <div className="sd-input flex items-center text-sd-muted">ADA · unlocks continuously (linear)</div>
          </div>
          <DateTimeField label="Start" value={start} onChange={setStart} testId="campaign-start-date-input" />
          <DateTimeField label="End (fully unlocked)" value={end} onChange={setEnd} testId="campaign-end-date-input" />
          <div className="sm:col-span-2">
            <DateTimeField label="Recovery date" value={recovery} onChange={setRecovery} testId="campaign-recovery-date-input" />
            <p className="mt-1.5 text-xs text-sd-muted" data-testid="recovery-note">
              You cannot take funds back before this date. After it you can recover everything still unclaimed, including unlocked rewards, so recipients should claim before it. Times are in your local time zone ({timeZone}).
            </p>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold" data-testid="recipients-count">
          Recipients ({rows.filter((r) => r.address.trim()).length})
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="sd-btn sd-btn-outline"
            onClick={() => setRows((rs) => [...rs, newRow()])}
            data-testid="add-recipient-row-button"
          >
            <Plus className="h-4 w-4" /> Add row
          </button>
          <button
            type="button"
            className="sd-btn sd-btn-outline"
            onClick={() => fileRef.current?.click()}
            data-testid="upload-csv-button"
          >
            <Upload className="h-4 w-4" /> Upload CSV
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv,text/plain"
            className="hidden"
            data-testid="csv-file-upload-input"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onCsv(f);
              e.target.value = "";
            }}
          />
        </div>
      </div>

        <div className="mt-3 sd-divider" data-testid="recipients-table">
          {rows.map((r, idx) => {
            const amt = Number(r.amount);
            const badAddr = r.address.trim() !== "" && !isValidAddress(r.address);
            const badAmt = r.amount.trim() !== "" && !(amt > 0);
            const share = total > 0 && amt > 0 ? Math.round((amt / total) * 100) : 0;
            return (
              <div key={r.key} className="grid grid-cols-[1fr_7rem_3rem_2.5rem] items-center gap-2 border-b border-sd-border py-2.5 sm:grid-cols-[1fr_8rem_3.5rem_2.5rem]" data-testid={`recipient-row-${idx}`}>
                <input
                  className="sd-input h-10 font-mono text-xs"
                  placeholder="addr_test1…"
                  value={r.address}
                  aria-invalid={badAddr}
                  onChange={(e) => updateRow(r.key, { address: e.target.value })}
                  data-testid={`recipient-address-input-${idx}`}
                />
                <input
                  className="sd-input h-10 text-right font-semibold"
                  placeholder="0"
                  inputMode="decimal"
                  value={r.amount}
                  aria-invalid={badAmt}
                  onChange={(e) => updateRow(r.key, { amount: e.target.value.replace(/[^0-9.]/g, "") })}
                  data-testid={`recipient-amount-input-${idx}`}
                />
                <span className="text-right text-sm text-sd-muted" data-testid={`recipient-share-${idx}`}>{share}%</span>
                <button type="button" className="sd-btn sd-btn-icon h-9 w-9" aria-label="Remove recipient" onClick={() => removeRow(r.key)} data-testid={`remove-recipient-button-${idx}`}>
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-wrap items-end gap-6">
            <div>
              <span className="text-sm text-sd-muted">Total to lock</span>
              <div className="font-heading text-2xl font-bold" data-testid="total-to-lock">{fmtAmount(total, asset)}</div>
            </div>
            <label className="block w-36">
              <span className="sd-label">Amount to lock</span>
              <input
                className="sd-input h-10 text-right"
                inputMode="decimal"
                value={lockInput ?? (total ? String(total) : "")}
                onChange={(e) => setLockInput(e.target.value.replace(/[^0-9.]/g, ""))}
                data-testid="lock-amount-input"
              />
            </label>
            {lockInput !== null && Number(lockInput) !== total ? (
              <button type="button" className="sd-btn sd-btn-outline h-10" onClick={() => setLockInput(null)} data-testid="match-total-button">Match total</button>
            ) : null}
          </div>
          <button
            type="button"
            className="sd-btn sd-btn-primary min-w-36"
            disabled={!allPassed || lock.isPending}
            onClick={() => lock.mutate()}
            data-testid="lock-funds-submit-button"
          >
            {lock.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Locking…</> : `Lock ${fmtAmount(lockAmount, asset)}`}
          </button>
        </div>
      </GlassCard>

      <GlassCard i={1} className="lg:col-span-4" data-testid="validation-checks-panel">
        <h2 className="text-base font-bold">Checked before locking</h2>
        <ul className="mt-3">
          {checks.map((c) => (
            <li key={c.id} className="border-t border-sd-border py-3" data-testid={`validation-check-${c.id}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-sd-muted">{c.label}</span>
                <span className={cn("sd-badge", !c.passed && "sd-badge-fail")} data-testid={`validation-check-${c.id}-status`}>
                  {c.passed ? "Passed" : "Not yet"}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-sd-muted/90">{c.detail}</p>
            </li>
          ))}
        </ul>
        <p className="border-t border-sd-border pt-3 text-sm text-sd-muted">
          These checks run in the app first, so a bad campaign is never sent to the chain.
        </p>
        <p className="mt-3 text-xs text-sd-muted">CSV format: one <span className="font-mono">address,amount</span> per line.</p>
      </GlassCard>
    </div>
  );
}

export default function Create() {
  return <WalletGate>{(wallet) => <CreateForm wallet={wallet} />}</WalletGate>;
}