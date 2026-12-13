import { useLocation } from "react-router-dom";
import { CardanoMark } from "@/components/CardanoMark";

// 7 faint Cardano icons behind every page. Fixed, full-screen, never clickable.
// They only drift on the home page: moving pixels under blurred cards on every page made the app lag.
const ICONS = [
  { size: 200, top: "8%", left: "4%", opacity: 0.1, anim: "sd-drift-a", d: "34s", delay: "-4s" },
  { size: 120, top: "14%", left: "78%", opacity: 0.12, anim: "sd-drift-b", d: "28s", delay: "-11s" },
  { size: 90, top: "46%", left: "90%", opacity: 0.09, anim: "sd-drift-c", d: "26s", delay: "-2s" },
  { size: 160, top: "62%", left: "10%", opacity: 0.08, anim: "sd-drift-b", d: "38s", delay: "-17s" },
  { size: 110, top: "78%", left: "54%", opacity: 0.11, anim: "sd-drift-a", d: "30s", delay: "-9s" },
  { size: 140, top: "36%", left: "40%", opacity: 0.08, anim: "sd-drift-c", d: "36s", delay: "-21s" },
  { size: 95, top: "86%", left: "84%", opacity: 0.12, anim: "sd-drift-b", d: "32s", delay: "-6s" },
];

export function CardanoBackground() {
  const drift = useLocation().pathname === "/";
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden" data-testid="cardano-background">
      {ICONS.map((ic, i) => (
        <div
          key={i}
          className={`absolute ${drift ? ic.anim : ""}`}
          style={{
            top: ic.top,
            left: ic.left,
            width: ic.size,
            height: ic.size,
            opacity: ic.opacity,
            color: "var(--sd-accent-soft)",
            ["--d" as string]: ic.d,
            animationDelay: ic.delay,
          }}
        >
          <CardanoMark className="h-full w-full" />
        </div>
      ))}
    </div>
  );
}