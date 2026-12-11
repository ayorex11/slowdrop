import { cn } from "@/lib/utils";

const ring = (count: number, radius: number, r: number, offsetDeg: number) =>
  Array.from({ length: count }, (_, i) => {
    const a = ((offsetDeg + (360 / count) * i) * Math.PI) / 180;
    return { cx: Math.cos(a) * radius, cy: Math.sin(a) * radius, r };
  });

// Cardano-style mark built from concentric rings of dots.
const DOTS = [
  ...ring(6, 16, 6.2, 0),
  ...ring(6, 30, 4.4, 30),
  ...ring(6, 34, 3.6, 0),
  ...ring(6, 47, 2.7, 30),
  ...ring(6, 52, 2.1, 0),
];

export function CardanoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="-60 -60 120 120" className={cn("block", className)} fill="currentColor" role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
      {title ? <title>{title}</title> : null}
      {DOTS.map((d, i) => (
        <circle key={i} cx={d.cx.toFixed(2)} cy={d.cy.toFixed(2)} r={d.r} />
      ))}
    </svg>
  );
}
