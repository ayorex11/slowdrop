import { useEffect, useRef, useSyncExternalStore } from "react";
import { CardanoMark } from "@/components/CardanoMark";
import { usePrefs } from "@/lib/prefs";

// viewBox coordinates. The text column (headline, tagline, wallet buttons) sits in the middle;
// coins and streams stay in the side gutters (wide) or in the band beside the logo (compact),
// so they never cross the text.
const W = 1100;
const H = 520;
const LOGO = { x: 550, y: 90 };
const DRIFT = 50;

interface Coin { x: number; y: number; r: number; img: string; name: string; period: number; phase: number }

const WIDE: Coin[] = [
  { x: 150, y: 200, r: 30, img: "/coins/a.png", name: "A token", period: 11, phase: 0.1 },
  { x: 160, y: 330, r: 27, img: "/coins/m.png", name: "M token", period: 13, phase: 0.55 },
  { x: 95, y: 430, r: 33, img: "/coins/butterfly.png", name: "Butterfly token", period: 9.5, phase: 0.3 },
  { x: 950, y: 190, r: 28, img: "/coins/bull.png", name: "Bull token", period: 12, phase: 0.8 },
  { x: 1010, y: 320, r: 29, img: "/coins/s.png", name: "S token", period: 14, phase: 0.2 },
  { x: 940, y: 440, r: 33, img: "/coins/ada.png", name: "ADA", period: 10, phase: 0.65 },
];

// Small screens: fewer, smaller coins kept above the headline.
const COMPACT: Coin[] = [
  { x: 300, y: 70, r: 40, img: "/coins/a.png", name: "A token", period: 11, phase: 0.1 },
  { x: 170, y: 150, r: 36, img: "/coins/butterfly.png", name: "Butterfly token", period: 9.5, phase: 0.3 },
  { x: 800, y: 70, r: 40, img: "/coins/s.png", name: "S token", period: 14, phase: 0.2 },
  { x: 930, y: 150, r: 36, img: "/coins/ada.png", name: "ADA", period: 10, phase: 0.65 },
];

const WIDE_QUERY = "(min-width: 1024px)";
function useWide() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(WIDE_QUERY);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE_QUERY).matches,
  );
}

// Curve stays high (above the headline) and drops down only near the coin.
function pathFor(cx: number, cy: number) {
  const c1x = LOGO.x + (cx - LOGO.x) * 0.5;
  const c1y = LOGO.y - 20;
  const c2x = cx + (LOGO.x - cx) * 0.05;
  const c2y = Math.min(cy - 60, LOGO.y + 30);
  return `M ${LOGO.x} ${LOGO.y} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${cx.toFixed(1)} ${cy.toFixed(1)}`;
}

// Offset toward the logo (0..DRIFT), ease-in-out, alternating.
function offsetAt(c: Coin, tSec: number) {
  const s = (1 - Math.cos(2 * Math.PI * (tSec / (2 * c.period) + c.phase))) / 2;
  const dx = LOGO.x - c.x;
  const dy = LOGO.y - c.y;
  const len = Math.hypot(dx, dy);
  return { ox: (dx / len) * DRIFT * s, oy: (dy / len) * DRIFT * s };
}

export function CardanoConstellation() {
  const wide = useWide();
  return <Constellation key={wide ? "wide" : "compact"} coins={wide ? WIDE : COMPACT} logoSize={wide ? 128 : 190} />;
}

function Constellation({ coins, logoSize }: { coins: Coin[]; logoSize: number }) {
  const { motionOff } = usePrefs();
  const coinRefs = useRef<(SVGGElement | null)[]>([]);
  const pathRefs = useRef<(SVGPathElement | null)[][]>(coins.map(() => []));
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const apply = (tSec: number) => {
      coins.forEach((c, i) => {
        const { ox, oy } = motionOff ? { ox: 0, oy: 0 } : offsetAt(c, tSec);
        coinRefs.current[i]?.setAttribute("transform", `translate(${ox.toFixed(2)} ${oy.toFixed(2)})`);
        const d = pathFor(c.x + ox, c.y + oy);
        pathRefs.current[i].forEach((p) => p?.setAttribute("d", d));
      });
    };
    if (motionOff) {
      apply(0);
      return;
    }
    let raf = 0;
    let last = 0;
    let visible = true;
    const t0 = performance.now();
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || t - last < 33) return; // ~30 fps is plenty for a slow drift, and skips work while scrolled away
      last = t;
      apply((t - t0) / 1000);
    };
    raf = requestAnimationFrame(loop);
    const el = rootRef.current;
    const io = el ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }) : null;
    if (el && io) io.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
    };
  }, [motionOff, coins]);

  return (
    <div ref={rootRef} className="pointer-events-none absolute inset-x-0 top-0 z-0 mx-auto w-full max-w-[1100px]" style={{ aspectRatio: `${W} / ${H}` }} aria-hidden data-testid="home-constellation">
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <radialGradient id="sd-coin-halo">
            <stop offset="45%" stopColor="#2F62FF" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#2F62FF" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="sd-coin-fill" cx="35%" cy="30%" r="75%">
            <stop offset="0%" stopColor="#8FACFF" />
            <stop offset="55%" stopColor="#2F62FF" />
            <stop offset="100%" stopColor="#1534B8" />
          </radialGradient>
        </defs>
        {coins.map((c, i) => {
          const d = pathFor(c.x, c.y);
          const setRef = (k: number) => (el: SVGPathElement | null) => {
            pathRefs.current[i][k] = el;
          };
          return (
            <g key={`s${i}`}>
              <path ref={setRef(0)} d={d} className="sd-stream-glow" />
              <path ref={setRef(1)} d={d} className="sd-stream-line" />
              <path ref={setRef(2)} d={d} className="sd-stream-dots" style={{ animationDelay: `${-i * 0.45}s` }} />
            </g>
          );
        })}
        {coins.map((c, i) => (
          <g key={`c${i}`} ref={(el) => { coinRefs.current[i] = el; }} data-testid={`home-coin-${i}`}>
            <circle cx={c.x} cy={c.y} r={c.r + 20} fill="url(#sd-coin-halo)" />
            <clipPath id={`sd-coin-clip-${i}`}>
              <circle cx={c.x} cy={c.y} r={c.r} />
            </clipPath>
            <circle cx={c.x} cy={c.y} r={c.r} fill="url(#sd-coin-fill)" />
            <image
              href={c.img}
              x={c.x - c.r}
              y={c.y - c.r}
              width={c.r * 2}
              height={c.r * 2}
              clipPath={`url(#sd-coin-clip-${i})`}
              preserveAspectRatio="xMidYMid slice"
            >
              <title>{c.name}</title>
            </image>
            <circle cx={c.x} cy={c.y} r={c.r} fill="none" stroke="rgba(214,226,255,0.6)" strokeWidth="1" />
          </g>
        ))}
      </svg>
      <div
        className="absolute"
        style={{ left: `${(LOGO.x / W) * 100}%`, top: `${(LOGO.y / H) * 100}%`, width: `${(logoSize / W) * 100}%`, transform: "translate(-50%, -50%)" }}
      >
        <div className="absolute inset-[-45%]" style={{ background: "radial-gradient(circle, rgb(var(--sd-accent-rgb) / 0.4) 0%, transparent 62%)" }} />
        <div className="sd-logo-pulse relative" style={{ color: "var(--sd-logo, #ffffff)" }}>
          <CardanoMark className="h-auto w-full" title="Cardano" />
        </div>
      </div>
    </div>
  );
}