import { CardanoMark } from "@/components/CardanoMark";
import { cn } from "@/lib/utils";

// Live-text "SlowDrop" wordmark; the "o" in "Drop" is the Cardano dot mark in accent blue.
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("sd-wordmark", className)} aria-label="SlowDrop" data-testid="brand-wordmark">
      <span aria-hidden>SlowDr</span>
      <CardanoMark className="sd-wordmark-o" />
      <span aria-hidden>p</span>
    </span>
  );
}
