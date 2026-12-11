import { useEffect, useRef } from "react";
import { CardanoMark } from "@/components/CardanoMark";
import { usePrefs } from "@/lib/prefs";

// viewBox coordinates
const W = 900;
const H = 470;
const LOGO = { x: 450, y: 82 };
const DRIFT = 45;

interface Coin { x: number; y: number; r: number; img: string; name: string; period: number; phase: number }
const COINS: Coin[] = [
  { x: 172, y: 212, r: 29, img: "/coins/a.png", name: "A token", period: 11, phase: 0.1 },
  { x: 252, y: 290, r: 26, img: "/coins/m.png", name: "M token", period: 13, phase: 0.55 },
  { x: 118, y: 356, r: 32, img: "/coins/butterfly.png", name: "Butterfly token", period: 9.5, phase: 0.3 },
  { x: 722, y: 198, r: 27, img: "/coins/bull.png", name: "Bull token", period: 12, phase: 0.8 },
  { x: 792, y: 274, r: 28, img: "/coins/s.png", name: "S token", period: 14, phase: 0.2 },
  { x: 742, y: 362, r: 33, img: "/coins/ada.png", name: "ADA", period: 10, phase: 0.65 },
];

function pathFor(cx: number, cy: number) {
  const c1x = LOGO.x + (cx - LOGO.x) * 0.42;
  const c1y = LOGO.y - 14;
  const c2x = cx - (cx - LOGO.x) * 0.12;
  const c2y = cy - 95;
  return `M ${LOGO.x} ${LOGO.y} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${cx.toFixed(1)} ${cy.toFixed(1)}`;
}

// Offset toward the logo (0..DRIFT px), ease-in-out, alternating.
function offsetAt(c: Coin, tSec: number) {
  const s = (1 - Math.cos((2 * Math.PI * (tSec / (2 * c.period) + c.phase)))) / 2;
  const dx = LOGO.x - c.x;
  const dy = LOGO.y - c.y;
  const len = Math.hypot(dx, dy);
  return { ox: (dx / len) * DRIFT * s, oy: (dy / len) * DRIFT * s };
}

export function CardanoConstellation() {
  const { motionOff } = usePrefs();
  const coinRefs = useRef<(SVGGElement | null)[]>([]);
  const pathRefs = useRef<(SVGPathElement | null)[][]>(COINS.map(() => []));

  useEffect(() => {
    const apply = (tSec: number) => {
      COINS.forEach((c, i) => {
        const { ox, oy } = motionOff ? { ox: 0, oy: 0 } : offsetAt(c, tSec);
        coinRefs.current[i]?.setAttribute("transform", `translate(${ox.toFixed(2)} ${oy.toFixed(2)})`);
        const d = pathFor(c.x + ox, c.y + oy);
        pathRefs.current[i].forEach((p) => p?.setAttribute("d", d));
      });
    };
    if (motionOff) { apply(0); return; }
    let raf = 0;
    const t0 = performance.now();
    const loop = (t: number) => {
      apply((t - t0) / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [motionOff]);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto w-full max-w-[900px]" style={{ aspectRatio: `${W} / ${H}` }} aria-hidden data-testid="home-constellation">
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <filter id="sd-blur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
          <filter id="sd-coin-glow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
          <radialGradient id="sd-coin-fill" cx="35%" cy="30%" r="75%">
            <stop offset="0%" stopColor="#8FACFF" />
            <stop offset="55%" stopColor="#2F62FF" />
            <stop offset="100%" stopColor="#1534B8" />
          </radialGradient>
        </defs>
        {COINS.map((c, i) => {
          const d = pathFor(c.x, c.y);
          const setRef = (k: number) => (el: SVGPathElement | null) => { pathRefs.current[i][k] = el; };
          return (
            <g key={`s${i}`}>
              <path ref={setRef(0)} d={d} className="sd-stream-glow" filter="url(#sd-blur)" />
              <path ref={setRef(1)} d={d} className="sd-stream-line" />
              <path ref={setRef(2)} d={d} className="sd-stream-dots" style={{ animationDelay: `${-i * 0.45}s` }} />
            </g>
          );
        })}
        {COINS.map((c, i) => (
          <g key={`c${i}`} ref={(el) => { coinRefs.current[i] = el; }} data-testid={`home-coin-${i}`}>
            <circle cx={c.x} cy={c.y} r={c.r + 6} fill="#2F62FF" opacity="0.55" filter="url(#sd-coin-glow)" />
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
        style={{ left: `${(LOGO.x / W) * 100}%`, top: `${(LOGO.y / H) * 100}%`, width: `${(128 / W) * 100}%`, transform: "translate(-50%, -50%)" }}
      >
        <div className="sd-logo-pulse text-white dark:text-white" style={{ color: "var(--sd-logo, #ffffff)" }}>
          <CardanoMark className="h-auto w-full" title="Cardano" />
        </div>
      </div>
    </div>
  );
}
