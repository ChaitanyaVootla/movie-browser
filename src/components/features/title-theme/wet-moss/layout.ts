/** Wet moss: where everything stands. A trunk at the left edge, its bough over the title, cushions of moss under it that go on into the rocks of the still. Pure. */
import { clamp, lerp, smoothstep } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import type { SurfaceScene } from "../kit/surface/measure";

export const PICTURE = "jtcAlXJL4Pk4q5btZqJSDfaEdQV";
/** The two of them, joined along the lower edge of the still. */
export const PEOPLE: readonly (readonly [number, number])[] = [
  [0.254, 0.46], [0.26, 0.62], [0.276, 0.67], [0.314, 0.7], [0.318, 0.765], [0.33, 0.79], [0.33, 1], [0.468, 1], [0.648, 1], [0.65, 0.68],
  [0.625, 0.76], [0.6, 0.755], [0.594, 0.69], [0.604, 0.56], [0.614, 0.42], [0.625, 0.32], [0.65, 0.25], [0.654, 0.14], [0.685, 0.118], [0.735, 0.15],
  [0.783, 0.27], [0.788, 0.35], [0.81, 0.46], [0.815, 0.59], [0.83, 0.7], [0.805, 0.74], [0.783, 0.67], [0.802, 1], [0.47, 1], [0.478, 0.76],
  [0.5, 0.75], [0.52, 0.81], [0.535, 0.78], [0.526, 0.7], [0.5, 0.59], [0.478, 0.43], [0.468, 0.33], [0.457, 0.3], [0.462, 0.22], [0.452, 0.145],
  [0.414, 0.125], [0.372, 0.14], [0.362, 0.21], [0.374, 0.285], [0.318, 0.325], [0.297, 0.39],
];

export interface Spot {
  x: number;
  y: number;
}
export interface MossScene extends SurfaceScene {
  /** Here the moss ends on the right: from there on the still is alone. */
  end: number;
}
/** A cushion. `tie` = how much of the bough's swing it takes along. */
export interface Ball extends Spot {
  z: number;
  r: number;
  tie: number;
}
/** One plant of moss: a small star on a short stalk. */
export interface Sprig extends Ball {
  n: readonly [number, number, number];
  tone: number;
  /** 1 in the open, 0 in the dark between two cushions. */
  open: number;
  seed: number;
  /** Below 1 a slender, hanging one. */
  wide: number;
}
export interface Wood {
  line: { x: number; y: number; z: number; r: number; tie: number }[];
}
export interface Frond extends Spot {
  long: number;
  angle: number;
  curl: number;
  seed: number;
}
/** Where a drop hangs. */
export interface Drip extends Spot {
  tie: number;
}
export interface Forest {
  woods: Wood[];
  balls: Ball[];
  sprigs: Sprig[];
  fronds: Frond[];
  dew: Ball[];
  drips: Drip[];
}

export function placeMoss(s: SurfaceScene): MossScene {
  const end = s.phone ? s.width + 60 : clamp(s.still.left + 0.262 * s.still.width, 120, s.width);
  // On phones their legs end in the dark over the title: there the bough may pass.
  const low = s.still.top + 0.74 * s.still.height;
  return { ...s, end, people: s.phone ? s.people.map((p) => ({ x: p.x, y: Math.min(p.y, low) })) : s.people };
}

/** The upper edge of the bank under the title. */
export function bankTop(s: MossScene, x: number): number {
  const foot = s.ink.top + s.ink.height;
  const wave = Math.sin(x * 0.019 + 0.6) * 7 + Math.sin(x * 0.043 + 2) * 4;
  if (s.phone) return foot + 8 + wave * 0.7;
  const right = s.ink.left + s.ink.width;
  return foot + 26 + wave + 24 * smoothstep(right - 90, right + 20, x) + 92 * smoothstep(right + 10, s.end + 30, x);
}

function through(points: readonly (readonly [number, number, number])[], tie: (q: number) => number, step = 9): Wood {
  const line: Wood["line"] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let j = i ? 1 : 0; j <= n; j++) {
      const t = j / n;
      const at = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      line.push({ x: at(0), y: at(1), z: 0, r: lerp(b[2], c[2], t), tie: tie((i + t) / (points.length - 1)) });
    }
  }
  return { line };
}

function woods(s: MossScene): Wood[] {
  const [ox, oy] = [s.ink.left - 48, s.ink.top - 104];
  if (s.phone) {
    const y = s.ink.top;
    return [through([[-16, y - 2, 13], [70, y - 17, 11], [170, y - 24, 9], [270, y - 17, 7], [s.width + 14, y - 34, 5]], (q) => q)];
  }
  const p = (x: number, y: number, r: number) => [x + ox, y + oy, r] as const;
  return [
    through([[2 + ox, -40, 37], [-4 + ox, s.height * 0.3, 35], [-3 + ox, s.height * 0.66, 39], [-16 + ox, s.height + 40, 58]], () => 0),
    through([p(-6, 118, 27), p(74, 66, 23), p(210, 40, 19), p(380, 42, 15), p(520, 64, 11), p(630, 58, 8), p(712, 82, 3.5)], (q) => q ** 1.4),
    through([p(408, 44, 8), p(478, 16, 6), p(560, 2, 4), p(610, -14, 3)], (q) => 0.45 + 0.4 * q),
    through([p(548, 63, 6), p(600, 88, 4.5), p(634, 124, 2.4)], (q) => 0.68 + 0.4 * q),
  ];
}

const bankBalls = (s: MossScene, rng: Rng): Ball[] => {
  const out: Ball[] = [];
  const rows = 7;
  const deep = s.height - s.ink.top - s.ink.height - 26;
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1);
    const r = lerp(19, s.phone ? 38 : 56, t);
    for (let x = -r * rng(); x < Math.min(s.width, s.end) + r * 0.4; x += r * between(rng, 1.05, 1.65)) {
      const rr = r * between(rng, 0.68, 1.25);
      out.push({ x, y: bankTop(s, x) + rr * 0.86 + Math.pow(t, 0.9) * deep * 0.92 + between(rng, -6, 6) * (0.4 + t), z: 60 + t * 230, r: rr, tie: 0 });
    }
  }
  return out;
};

/** Moss on wood: on top of the bough, in patches down the trunk. */
const woodBalls = (list: Wood[], phone: boolean, rng: Rng): Ball[] => {
  const out: Ball[] = [];
  list.forEach(({ line }, w) => {
    const trunk = w === 0 && !phone;
    line.forEach((p, i) => {
      const grown = 0.5 + 0.5 * Math.sin(i * 0.37 + w * 2) + 0.35 * Math.sin(i * 0.9 + w);
      if (trunk) {
        for (let k = 0; k < 2; k++) {
          const a = between(rng, -0.3, 1.25);
          if (rng() < 0.25 + 0.5 * grown) out.push({ x: p.x + Math.sin(a) * p.r * 0.86, y: p.y + between(rng, -5, 5), z: p.z + Math.cos(a) * p.r * 0.8, r: between(rng, 7, 17), tie: 0 });
        }
      } else if (rng() < 0.55 + 0.45 * grown) {
        const r = clamp(p.r * between(rng, 0.62, 0.98) + 2.5, 4, 19);
        out.push({ x: p.x + between(rng, -3, 3), y: p.y - p.r * 0.55 - r * 0.12, z: p.z + between(rng, -0.2, 0.5) * p.r, r, tie: p.tie });
        if (p.r > 8 && rng() < 0.5) out.push({ x: p.x, y: p.y + p.r * between(rng, -0.2, 0.5), z: p.z + p.r * 0.75, r: r * between(rng, 0.4, 0.66), tie: p.tie });
      }
    });
  });
  return out;
};

/** Plants over the cushions; none inside another one. */
function sprigsOn(balls: Ball[], phone: boolean, rng: Rng): Sprig[] {
  const out: Sprig[] = [];
  balls.forEach((b, i) => {
    const near = balls.filter((o, j) => j !== i && Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z) < o.r + b.r);
    const apart = clamp(2.9 + b.r * 0.022, 3, 4);
    const many = Math.round((6.28 * b.r * b.r) / (apart * apart));
    for (let k = 0; k < many; k++) {
      const z = between(rng, -0.12, 1);
      const a = rng() * Math.PI * 2;
      const flat = Math.sqrt(1 - z * z);
      const n = [Math.cos(a) * flat, Math.sin(a) * flat, z] as const;
      if (n[1] > 0.55) continue;
      // No cushion is a ball.
      const lump = b.r * (1 + 0.13 * Math.sin(a * 3 + b.x) + 0.1 * Math.sin(a * 5 + z * 7 + b.y));
      const at = { x: b.x + n[0] * lump, y: b.y + n[1] * lump * 0.9, z: b.z + n[2] * lump };
      let gap = 1e3;
      for (const o of near) gap = Math.min(gap, Math.hypot(at.x - o.x, (at.y - o.y) / 0.9, at.z - o.z) - o.r);
      if (gap < -1) continue;
      out.push({ ...at, n, r: (4.5 + b.r * 0.045) * between(rng, 0.7, 1.35), tie: b.tie, tone: clamp(rng() * 0.34 + 0.66 * (0.5 + 0.5 * Math.sin(b.x * 0.05 + b.y * 0.031 + b.r)), 0, 1), open: smoothstep(-2, b.r * 0.42, gap), seed: rng(), wide: 1 });
    }
  });
  return out;
}

export function growForest(s: MossScene, rng: Rng): Forest {
  const wood = woods(s);
  const balls = [...woodBalls(wood, s.phone, rng), ...bankBalls(s, rng)];
  const sprigs = sprigsOn(balls, s.phone, rng);
  // The best places for dew are out in the open.
  const open = sprigs.filter((p) => p.open > 0.75 && p.n[2] > 0.15 && p.n[1] < 0.2);
  const dew: Ball[] = Array.from({ length: Math.min(open.length, s.phone ? 420 : 1150) }, () => {
    const p = open[Math.floor(rng() * open.length)];
    return { x: p.x + p.n[0] * p.r * 0.85, y: p.y + p.n[1] * p.r * 0.85, z: p.z + p.n[2] * p.r, r: between(rng, 0.5, 1) ** 2, tie: p.tie };
  });
  // Old man's beard under the bough.
  const drips: Drip[] = [];
  wood.slice(s.phone ? 0 : 1).forEach(({ line }, w) => {
    let next = between(rng, 2, 5);
    line.forEach((p, i) => {
      if (p.x < (s.phone ? 6 : 40)) return;
      const tufts = w === 0 ? 2 : 1;
      for (let k = 0; k < tufts; k++) if (rng() < 0.62) {
        const n = [between(rng, -0.22, 0.22), 1, between(rng, 0, 0.3)] as const;
        const strands = rng() < 0.5 ? 1 : 2;
        for (let q = 0; q < strands; q++) {
          sprigs.push({ x: p.x + between(rng, -4, 4), y: p.y + p.r * 0.7, z: p.z + p.r * between(rng, 0, 0.7), n, r: between(rng, 11, s.phone ? 18 : 34) * (0.55 + 0.45 * Math.sin(i * 0.31 + w) ** 2), tie: p.tie, tone: between(rng, 0.45, 1), open: 0.7, seed: rng(), wide: 0.42 });
        }
      }
      if (i >= next) {
        drips.push({ x: p.x, y: p.y + p.r + 5, tie: p.tie });
        next = i + between(rng, s.phone ? 4 : 5, s.phone ? 7 : 9.5);
      }
    });
  });
  // The fine lines of the letters end in a drop: the first stem, the g, the last stem.
  for (const [u, v] of [[0.094, 0.985], [0.648, 0.955], [0.905, 0.93]] as const) drips.unshift({ x: s.ink.left + u * s.ink.width, y: s.ink.top + v * s.ink.height, tie: 0 });
  const fronds: Frond[] = [];
  const root = (x: number, n: number, long: number, lean: number) => {
    for (let i = 0; i < n; i++) fronds.push({ x: x + between(rng, -9, 9), y: bankTop(s, x) + between(rng, 8, 34), long: long * between(rng, 0.7, 1.12), angle: lerp(-1.15, 1.15, (i + 0.5) / n) + lean + between(rng, -0.12, 0.12), curl: between(rng, 0.5, 1.05), seed: rng() });
  };
  if (!s.phone) {
    root(s.ink.left + s.ink.width + 24, 6, 98, 0.1);
    root(s.ink.left - 34, 4, 66, 0.5);
  } else {
    root(12, 3, 48, 0.5);
    root(s.width - 12, 3, 48, -0.5);
  }
  return { woods: wood, balls, sprigs, fronds, dew, drips };
}
