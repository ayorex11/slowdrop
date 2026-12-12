import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { HOW_ID, setHowInView } from "@/lib/howItWorks";
import { cn } from "@/lib/utils";

type Mode = "create" | "receive";

const MODES: { id: Mode; label: string }[] = [
  { id: "create", label: "Creating a Payment" },
  { id: "receive", label: "Receiving a Payment" },
];

const STEPS: Record<Mode, { title: string; body: string }[]> = {
  create: [
    { title: "Connect your wallet", body: "Choose Lace, Eternl or Vespr on the Cardano preprod network." },
    { title: "Add recipients", body: "Enter addresses and amounts, then pick the start, end and recovery dates." },
    { title: "Lock the funds", body: "The plan is checked first. Then you sign once and the funds are locked." },
    { title: "Watch and manage", body: "See what has unlocked. After the recovery date, take back whatever was never claimed." },
  ],
  receive: [
    { title: "Connect your wallet", body: "Use the wallet that the organizer sent the funds to." },
    { title: "Open Receive", body: "Find your campaign and see its schedule." },
    { title: "Watch it unlock", body: "Your balance grows every second as time passes." },
    { title: "Claim", body: "Claim what has unlocked whenever you like, but before the recovery date. The rest keeps unlocking." },
  ],
};

export function HowItWorks() {
  const [mode, setMode] = useState<Mode>("create"); // selected tab (thumb position)
  const [shown, setShown] = useState<Mode>("create"); // text currently displayed
  const [phase, setPhase] = useState<"idle" | "out" | "in">("idle");
  const timer = useRef<number | undefined>(undefined);
  const sectionRef = useRef<HTMLElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => setHowInView(e.isIntersecting), {
      rootMargin: "-35% 0px -35% 0px",
    });
    obs.observe(el);
    return () => {
      obs.disconnect();
      setHowInView(false);
      window.clearTimeout(timer.current);
    };
  }, []);

  const select = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    setPhase("out");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setShown(m);
      setPhase("in");
    }, 200);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = MODES.findIndex((m) => m.id === mode);
    let next = -1;
    if (e.key === "ArrowRight") next = (idx + 1) % MODES.length;
    else if (e.key === "ArrowLeft") next = (idx - 1 + MODES.length) % MODES.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = MODES.length - 1;
    if (next < 0) return;
    e.preventDefault();
    select(MODES[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <section ref={sectionRef} id={HOW_ID} className="relative z-10 scroll-mt-28 pt-24 pb-10" aria-labelledby="how-heading" data-testid="how-it-works-section">
      <div className="flex flex-col items-center text-center">
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-sd-accent dark:text-[#8FACFF]" data-testid="how-eyebrow">
          How it works
        </span>
        <h2 id="how-heading" className="mt-2 font-heading text-[clamp(1.75rem,3.6vw,2.5rem)] font-bold tracking-tight" data-testid="how-heading">
          Four simple steps
        </h2>

        <div
          role="tablist"
          aria-label="Choose a guide"
          onKeyDown={onKey}
          className="relative mt-6 grid grid-cols-2 rounded-full border border-sd-border p-1 backdrop-blur-xl"
          style={{ background: "var(--sd-surface)" }}
          data-testid="how-mode-toggle"
        >
          <span
            aria-hidden
            className="sd-seg-thumb absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full"
            style={{ transform: mode === "receive" ? "translateX(100%)" : "translateX(0)" }}
          />
          {MODES.map((m, i) => (
            <button
              key={m.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`how-tab-${m.id}`}
              aria-selected={mode === m.id}
              aria-controls="how-steps"
              tabIndex={mode === m.id ? 0 : -1}
              onClick={() => select(m.id)}
              className={cn("sd-seg relative z-10 h-10 rounded-full px-3 text-[13px] font-semibold sm:px-5 sm:text-sm", mode === m.id ? "text-white" : "text-sd-muted")}
              data-testid={`how-mode-${m.id}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div id="how-steps" role="tabpanel" aria-labelledby={`how-tab-${mode}`} className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="how-steps">
        {STEPS.create.map((_, i) => (
          <article key={i} className="sd-glass sd-glass-hover p-6 text-left" data-testid={`how-step-${i + 1}`}>
            <span className="sd-step-num" data-testid={`how-step-${i + 1}-number`}>{i + 1}</span>
            {/* Both texts share one grid cell so the card height never changes. */}
            <div className="mt-5 grid">
              {MODES.map((m) => {
                const visible = m.id === shown;
                const s = STEPS[m.id][i];
                return (
                  <div
                    key={m.id}
                    aria-hidden={!visible}
                    className={cn(
                      "[grid-area:1/1]",
                      !visible && "invisible",
                      visible && phase === "out" && "sd-step-out",
                      visible && phase === "in" && "sd-step-in",
                    )}
                    style={{ "--i": i } as CSSProperties}
                  >
                    <h3 className="font-heading text-lg font-semibold" data-testid={visible ? `how-step-${i + 1}-title` : undefined}>
                      {s.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-sd-muted" data-testid={visible ? `how-step-${i + 1}-body` : undefined}>
                      {s.body}
                    </p>
                  </div>
                );
              })}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}