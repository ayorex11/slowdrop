import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addDays, startOfDay } from "date-fns";
import { CalendarIcon, Loader2, Plus, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { GlassCard, WalletGate } from "@/components/Glass";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { readDisplayName } from "@/hooks/useSlowdrop";
import { cn } from "@/lib/utils";
import { fmtAmount, fmtDate, fmtNumber, isValidAddress, parseRecipientsCsv, runChecks } from "@/lib/vesting";
import { createCampaign, type ScheduleType, type WalletSession } from "@/services/slowdrop";

const SCHEDULE_LABELS: Record<ScheduleType, string> = {
  linear: "Linear (continuous unlock)",
  linear_cliff: "Linear + cliff",
};

interface Row { key: string; address: string; amount: string }
let rowSeq = 0;
const newRow = (address = "", amount = ""): Row => ({ key: `r${++rowSeq}`, address, amount });

function DateField({ label, value, onChange, testId }: { label: string; value: Date | undefined; onChange: (d: Date | undefined) => void; testId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <span className="sd-label">{label}</span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger className="sd-input flex items-center justify-between text-left" data-testid={testId}>
          <span className={cn(!value && "text-sd-muted")}>{value ? fmtDate(value.getTime()) : "Pick a date"}</span>
          <CalendarIcon className="h-4 w-4 text-sd-muted" />
        </PopoverTrigger>
        <PopoverContent className="sd-pop w-auto rounded-2xl p-2" align="start">
          <Calendar
            mode="single"
            selected={value}
            onSelect={(d) => { onChange(d); setOpen(false); }}
            defaultMonth={value}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

function CreateForm({ wallet }: { wallet: WalletSession }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [schedule, setSchedule] = useState<ScheduleType>("linear");
  const [assetUnit, setAssetUnit] = useState(wallet.balances[0]?.asset.unit ?? "lovelace");
  const [start, setStart] = useState<Date | undefined>(() => startOfDay(new Date()));
  const [end, setEnd] = useState<Date | undefined>(() => addDays(startOfDay(new Date()), 90));
  const [cliff, setCliff] = useState<Date | undefined>(() => addDays(startOfDay(new Date()), 30));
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
        schedule,
        start: start?.getTime() ?? null,
        end: end?.getTime() ?? null,
        cliff: schedule === "linear_cliff" ? cliff?.getTime() ?? null : null,
        recipients: parsed,
        lockAmount,
        balance: balance.amount,
        asset,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [name, schedule, start, end, cliff, rows, lockAmount, balance.amount, asset],
  );
  const allPassed = checks.every((c) => c.passed);

  const lock = useMutation({
    mutationFn: () =>
      createCampaign({
        name,
        schedule,
        assetUnit,
        start: start!.getTime(),
        end: end!.getTime(),
        cliff: schedule === "linear_cliff" ? cliff!.getTime() : null,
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
            <span className="sd-label">Schedule</span>
            <Select value={schedule} onValueChange={(v: string) => setSchedule(v as ScheduleType)}>
              <SelectTrigger className="h-11 w-full rounded-xl border-sd-border bg-[var(--sd-input)] px-3.5 text-sd-text" data-testid="campaign-schedule-select">
                <SelectValue>{(v) => SCHEDULE_LABELS[v as ScheduleType]}</SelectValue>
              </SelectTrigger>
              <SelectContent className="sd-pop rounded-xl">
                <SelectItem value="linear" data-testid="schedule-option-linear">{SCHEDULE_LABELS.linear}</SelectItem>
                <SelectItem value="linear_cliff" data-testid="schedule-option-cliff">{SCHEDULE_LABELS.linear_cliff}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DateField label="Start" value={start} onChange={setStart} testId="campaign-start-date-input" />
          <DateField label="End" value={end} onChange={setEnd} testId="campaign-end-date-input" />
          {schedule === "linear_cliff" ? (
            <DateField label="Cliff (nothing unlocks before this date)" value={cliff} onChange={setCliff} testId="campaign-cliff-date-input" />
          ) : null}
          <div>
            <span className="sd-label">Asset</span>
            <Select value={assetUnit} onValueChange={(v: string) => { setAssetUnit(v); }}>
              <SelectTrigger className="h-11 w-full rounded-xl border-sd-border bg-[var(--sd-input)] px-3.5 text-sd-text" data-testid="campaign-asset-select">
                <SelectValue>{(v) => wallet.balances.find((b) => b.asset.unit === v)?.asset.ticker ?? ""}</SelectValue>
              </SelectTrigger>
              <SelectContent className="sd-pop rounded-xl">
                {wallet.balances.map((b) => (
                  <SelectItem key={b.asset.unit} value={b.asset.unit} data-testid={`asset-option-${b.asset.ticker.toLowerCase()}`}>
                    {b.asset.ticker} · {fmtNumber(b.amount, 0)} available
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
