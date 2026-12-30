/** Cars: a big fender in candy red stands in the still's desert; wipe the dust off, wash it, see the neon run over it. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { MATERIAL, MOST_POOLS, MOST_RUNS, MOST_SIGNS } from "./material";

/** He begins here, in shares of the still. */
export const HIM = 0.4;
const SAND = [0.8, 0.72, 0.6] as const;
const WATER = [0.86, 0.88, 0.94] as const;
/** Teal, pink, amber, green, violet: a main road at dusk. */
const HUES = [0.05, 0.9, 0.85, 1, 0.12, 0.5, 1, 0.55, 0.06, 0.12, 1, 0.3, 0.5, 0.2, 1];

/** The fender's outline (a soft-cornered oval, most of it below the hero) and its lines, for any hero. */
export function shapeOf(s: SurfaceScene) {
  const { ink } = s;
  const k = clamp(ink.width / 500, 0.55, 1.3);
  if (s.phone) {
    // Under his wheels, not over them.
    const top = clamp(s.still.top + 0.81 * s.still.height, ink.top - 58, ink.top - 24);
    const cy = s.height + 120;
    return { k, body: [s.width * 0.4, cy, s.width * 0.95, cy - top], trim: [s.width * 0.2, ink.top - 12, s.width, 26], end: s.width * 1.2, gap: [0, 0], land: [top - 6, top + 4] };
  }
  const him = s.still.left + HIM * s.still.width;
  const right = Math.min(him - 36, ink.left + ink.width + 270 * k);
  const top = Math.max(76, ink.top - 128 * k);
  const cx = right * 0.28;
  const cy = s.height + 165;
  return {
    k, body: [cx, cy, right - cx, cy - top], trim: [cx * 0.6, ink.top - 34 * k, right - cx * 0.6, 62 * k], end: right - 34 * k,
    gap: right > ink.left + ink.width + 170 ? [ink.left + ink.width + 96 * k, -26 * k] : [0, 0],
    // On a wide page the still begins to the right of the fender: the land has to reach on into it, past its dark edge.
    land: [s.width < 1000 ? Math.min(right, s.still.left + 250) * 0.4 : Math.min(Math.max(right, him - 140), s.still.left + 250), Math.min(him - 10, s.still.left + 380)],
  };
}

const ease = (t: number) => t * t * (3 - 2 * t);

function play({ scene: s, field, bits, time, rng, toLetters }: Stage): Play {
  const shape = shapeOf(s);
  const { k } = shape;
  const { ink } = s;
  const pass = { x: -3, much: 0 };
  const pools = Array.from({ length: MOST_POOLS }, () => ({ x: 0, y: 0, r: 0, wet: 0, id: 0 }));
  const runs: { x: number; from: number; y: number; r: number; v: number; to: number }[] = [];
  const signs = Array.from({ length: MOST_SIGNS }, (_, i) => ({ x: 9, y: [0.2, 0.1, 0.24, 0.02, 0.16][i], much: 0 }));
  let [night, dust, turn, poured] = [0, 1, 0, 0];

  /** Fresh dust from x on to the right end. */
  const settle = (x: number) => {
    const { data, cols, rows, cell } = field;
    if (!field.used) return;
    const from = clamp(Math.floor(x / cell), 0, cols);
    for (let j = 0; j < rows; j++) data.fill(0, (j * cols + from) * 4, (j + 1) * cols * 4);
    field.dirty = { from: 0, to: rows - 1 };
  };
  const puffs = (x: number, y: number, n: number, wide: number, speed: number) =>
    bits.throw({ kind: "puff", n, x, y, wide, size: [16 * k, 92 * k], speed, angle: Math.PI - 0.12, spread: 0.5, color: SAND, life: 2.4 });
  /** A car goes by, from the right to the left; the road's dust comes after it. */
  const drive = (delay: number, dusty: boolean) => {
    const me = ++turn;
    const end = Math.min(shape.body[0] + shape.body[2], s.width);
    time.over(1.9, (t) => {
      if (me !== turn) return;
      pass.x = 1.25 - 2.7 * t;
      pass.much = Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.6;
      if (dusty) settle(end * (1 - 1.5 * Math.max(0, t - 0.2)));
    }, delay);
    for (let i = 0; i < 5; i++) time.after(delay + 0.25 + i * 0.17, () => me === turn && puffs(end * (1.02 - i * 0.12), s.height - (40 + 30 * i) * k, 5, 90 * k, 190 * k));
  };

  const drops = (x: number, y: number, n: number, speed: number) => {
    bits.throw({ kind: "drop", n, x, y, wide: 16 * k, size: [1.2 * k, 5 * k], speed, angle: -Math.PI / 2, spread: 1.9, color: WATER });
    time.after(0.06, () => bits.throw({ kind: "drop", n: Math.ceil(n * 0.7), x, y, wide: 44 * k, size: [1 * k, 3 * k], speed: speed * 0.62, angle: -Math.PI / 2, spread: 1.5, color: WATER }));
  };
  const pour = (x: number, y: number, r: number, n: number) => {
    const p = pools[poured++ % MOST_POOLS];
    const id = ++p.id;
    Object.assign(p, { x, y, r: r * 0.4, wet: 1 });
    time.over(0.4, (t) => p.id === id && (p.r = r * (0.4 + 0.6 * (1 - (1 - t) ** 3))));
    time.over(0.4, (t) => p.id === id && field.press(x, y, r * (0.3 + 0.55 * t), 10));
    time.over(3.5, (t) => p.id === id && (p.wet = 1 - t), 8);
    for (let i = 0; i < n; i++) {
      time.after(0.12 + rng() * 0.9, () => {
        if (runs.length >= MOST_RUNS) runs.shift();
        const from = y + between(rng, -0.1, 0.6) * r;
        runs.push({ x: x + between(rng, -0.85, 0.85) * r, from, y: from, r: between(rng, 4.5, 8) * k, v: 30, to: Math.min(s.height + 30, from + between(rng, 170, 480) * k) });
      });
    }
    drops(x, y, Math.round(r / 5), 460 * k);
  };

  /** Evening: the dust is blown off, the lights of the main road slide over the paint one by one, then it is day and somebody drives by. */
  const evening = () => {
    const me = ++turn;
    const mine = (run: (t: number) => void) => (t: number) => me === turn && run(t);
    pass.much = 0;
    time.over(0.7, mine((t) => (dust = 1 - t)));
    puffs(s.width * 0.2, ink.top, 10, 220 * k, 420 * k);
    time.after(0.12, () => puffs(s.width * 0.36, s.height * 0.8, 8, 200 * k, 420 * k));
    time.over(1.1, mine((t) => (night = ease(t))), 0.25);
    signs.forEach((g, i) => time.over(2.5, mine((t) => Object.assign(g, { x: 1.5 - 3 * t, much: Math.min(1, t * 8, (1 - t) * 8) })), 0.7 + i * 0.78));
    time.over(1.3, mine((t) => (night = 1 - ease(t))), 5.9);
    time.after(6.9, () => me === turn && drive(0, true));
    time.over(1.5, (t) => (dust = Math.max(dust, ease(t))), 7.3);
  };

  return {
    stroke: ({ from, to, speed }) => {
      const clear = clamp(toLetters(to.x, to.y) / (60 * k), 0.15, 1);
      field.stroke(from.x, from.y, to.x, to.y, (42 + 18 * Math.min(1, speed / 1500)) * k, 10);
// What comes off hangs behind the hand for a moment.
      if (rng() < 0.12 + speed / 5000) bits.throw({ kind: "puff", n: 1, x: from.x, y: from.y, wide: 30 * k, size: [10 * k * clear, 46 * k * clear], speed: 40 + speed * 0.05, angle: Math.atan2(from.y - to.y, from.x - to.x), spread: 1.3, color: SAND, life: 1.3 });
    },
    click: (go, x, y) => {
      if (go === 1) pour(x, y, 118 * k, 7);
      else if (go === 2) {
        pour(x, y, 170 * k, 7);
        time.after(0.2, () => pour(clamp(x + between(rng, 150, 230) * k, 60, s.width - 60), y - 50 * k, 90 * k, 4));
      } else {
        drops(x, y, 14, 380 * k);
        evening();
      }
    },
    alone: (n) => drive(0, n > 1 && field.used !== null),
    step: (dt) => {
      let moving = false;
      for (const r of runs) {
        if (r.y >= r.to) continue;
        moving = true;
        // It hangs, lets go, hangs again.
        const want = (60 + 190 * (0.5 + 0.5 * Math.sin(r.y * 0.045 + r.x)) ** 2) * k;
        r.v += (want - r.v) * Math.min(1, dt * 5);
        const y = r.y + r.v * dt;
        field.stroke(r.x, r.y, r.x, y, 9 * k, 9);
        r.y = y;
      }
      if (runs.length && pools.every((p) => p.wet <= 0)) runs.length = 0;
      return moving;
    },
    values: () => ({
      uBody: shape.body, uScale: k, uTrim: shape.trim, uTrim2: [4.6 * k, shape.end], uGap: shape.gap, uLand: shape.land, uNight: night, uDust: dust, uPass: [pass.x, pass.much],
      uSign: signs.flatMap((g) => [g.x, g.y, g.much, 0]), uHue: HUES, uWet: Math.max(...pools.map((p) => p.wet)),
      uPool: pools.flatMap((p) => [p.x, p.y, p.r, p.wet]), uRuns: runs.length,
      uRun: Array.from({ length: MOST_RUNS }, (_, i) => runs[i]).flatMap((r) => (r ? [r.x, r.from, r.y, r.r * Math.min(1, 1.6 * Math.max(...pools.map((p) => p.wet)))] : [0, 0, 0, 0])),
    }),
  };
}

export const CANDY_PAINT: SurfaceSpec = {
  id: "candy-paint", picture: "sOLgkBKf1gjMRc4yXxM5aciXdfr",
  people: [[0.4, 0.55], [0.405, 0.36], [0.45, 0.3], [0.53, 0.27], [0.64, 0.29], [0.72, 0.35], [0.745, 0.2], [0.8, 0.17], [0.88, 0.2], [0.96, 0.27], [0.96, 0.43], [0.9, 0.48], [0.925, 0.62], [0.915, 0.76], [0.85, 0.8], [0.5, 0.81], [0.43, 0.73]],
  material: MATERIAL,
  uniforms: {
    uBody: "vec4", uScale: "float", uTrim: "vec4", uTrim2: "vec2", uGap: "vec2", uLand: "vec2", uNight: "float", uDust: "float", uPass: "vec2", uSign: `vec4[${MOST_SIGNS}]`, uHue: `vec3[${MOST_SIGNS}]`,
    uWet: "float", uPool: `vec4[${MOST_POOLS}]`, uRuns: "float", uRun: `vec4[${MOST_RUNS}]`,
  },
  letters: "mine", heal: 0, rim: 0, alone: [0.4, 21, 32],
  area: (s) => {
    const { body, land } = shapeOf(s);
    return s.phone ? { left: 0, top: Math.max(0, s.ink.top - 190), width: s.width, height: s.height } : { left: 0, top: 0, width: Math.min(s.width, Math.max(body[0] + body[2] + 205, land[1] + 8, s.ink.left + s.ink.width + 20)), height: s.height };
  },
  play,
};
