/**
 * A still drawing of the black hole in SVG: what shows before the live model
 * draws, wherever WebGL2 is missing, and on the Spotlight panels (which never
 * run WebGL). Proportions follow the model: the disk's outer edge at 40% of the
 * width, the shadow a quarter of the disk's radius, the camera 5 degrees above
 * the disk, the left side beamed brighter.
 *
 * Drawn from scratch (shapes and gradients), not traced from any film image.
 */

const W = 1600;
const H = 1000;
const CX = W / 2;
const CY = H / 2;
const DISK_RX = 0.4 * W;
const DISK_RY = 54;
const SHADOW = 0.2476 * DISK_RX;

/** A fixed, seeded starfield (same on server and client), kept off the shadow. */
const STARS: { x: number; y: number; r: number; o: number }[] = (() => {
  let seed = 20141107;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const out: { x: number; y: number; r: number; o: number }[] = [];
  while (out.length < 170) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 0.8 + rand() * rand() * 2.6;
    const o = 0.25 + rand() * 0.6;
    if (Math.hypot(x - CX, y - CY) < SHADOW * 1.6) continue;
    out.push({ x: Math.round(x), y: Math.round(y), r: Math.round(r * 10) / 10, o: Math.round(o * 100) / 100 });
  }
  return out;
})();

export function HoleDrawing({
  id,
  className,
  fit = "meet",
}: {
  id: string;
  className?: string;
  /** "meet" matches the live model's framing; "slice" fills a strip (the panels). */
  fit?: "meet" | "slice";
}) {
  const p = (name: string) => `${id}-${name}`;
  const front = `M ${CX - DISK_RX} ${CY} A ${DISK_RX} ${DISK_RY} 0 0 0 ${CX + DISK_RX} ${CY}`;
  const back = `M ${CX - DISK_RX} ${CY} A ${DISK_RX} ${DISK_RY} 0 0 1 ${CX + DISK_RX} ${CY}`;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio={`xMidYMid ${fit}`}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={p("glow")} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#f6cf96" stopOpacity="0.16" />
          <stop offset="0.45" stopColor="#f6cf96" stopOpacity="0.05" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        {/* Beaming: the approaching (left) side brighter. */}
        <linearGradient id={p("disk")} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff1d6" stopOpacity="0.15" />
          <stop offset="0.28" stopColor="#ffe2b0" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#f6cf96" stopOpacity="0.9" />
          <stop offset="0.75" stopColor="#d88a46" stopOpacity="0.6" />
          <stop offset="1" stopColor="#8a4a20" stopOpacity="0.1" />
        </linearGradient>
        {/* The lensed far side: bright over the top, thin and faint underneath. */}
        <linearGradient id={p("arc")} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ffe8c2" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#f6cf96" stopOpacity="0.35" />
          <stop offset="1" stopColor="#f6cf96" stopOpacity="0.55" />
        </linearGradient>
        <filter id={p("soft")} x="-20%" y="-60%" width="140%" height="220%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <filter id={p("bloom")} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="22" />
        </filter>
      </defs>
      <g fill="#fff">
        {STARS.map((star, index) => (
          <circle key={index} cx={star.x} cy={star.y} r={star.r} opacity={star.o} />
        ))}
      </g>
      <rect width={W} height={H} fill={`url(#${p("glow")})`} />
      {/* Far half of the disk, behind the hole. */}
      <path d={back} fill="none" stroke={`url(#${p("disk")})`} strokeWidth="34" filter={`url(#${p("soft")})`} />
      {/* The far side seen over and under the shadow. */}
      <ellipse
        cx={CX}
        cy={CY}
        rx={SHADOW * 1.32}
        ry={SHADOW * 1.22}
        fill="none"
        stroke={`url(#${p("arc")})`}
        strokeWidth="44"
        filter={`url(#${p("bloom")})`}
        opacity="0.6"
      />
      <ellipse
        cx={CX}
        cy={CY}
        rx={SHADOW * 1.3}
        ry={SHADOW * 1.2}
        fill="none"
        stroke={`url(#${p("arc")})`}
        strokeWidth="18"
        filter={`url(#${p("soft")})`}
      />
      {/* The shadow and the photon ring at its edge. */}
      <circle cx={CX} cy={CY} r={SHADOW} fill="#000" />
      <circle cx={CX} cy={CY} r={SHADOW + 3} fill="none" stroke="#fff3dc" strokeOpacity="0.85" strokeWidth="2.5" />
      {/* Near half of the disk, in front of the hole. */}
      <path d={front} fill="none" stroke={`url(#${p("disk")})`} strokeWidth="40" filter={`url(#${p("soft")})`} />
      <path d={front} fill="none" stroke="#fff6e4" strokeOpacity="0.5" strokeWidth="6" />
    </svg>
  );
}
