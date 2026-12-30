/** Dark: a cave in which time runs the other way. Everything in it is worked out from one number, so it can also be turned round. */
import { clamp, smoothstep, type Point } from "../kit/geometry";
import type { Bit } from "../kit/surface/bits";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { CAVE_MATERIAL, MOST_DROPS, MOST_RINGS } from "./cave.glsl";
import { pointer } from "./pointer";

/** The lowest point of his path in the still, a share of its height: there the pool begins. */
const PATH = 0.87;
/** Seconds of the cave's time a drop takes from the pool to the roof, how long it hangs there, and how long rings run before it. */
const RISE = 1.9;
const HANG = 0.55;
const RINGS = 2.4;
/** The cave's time when it first stands still again after opening. */
const STILL_AT = 4.35;
/** He, across the still. */
export const BOY = 0.501;
/** The title's gaps, in shares of its width: far drops rise through them. */
const GAPS = [0.215, 0.515, 0.8];

export interface Source {
  x: number;
  water: number;
  roof: number;
  r: number;
  every: number;
  shift: number;
}
/** A drop that rises once: from (x, y) by `high`, begins at `t`. */
export interface Lift {
  t: number;
  x: number;
  y: number;
  high: number;
  long: number;
  r: number;
  ring: number;
}

/** Share of the way up after `u` of the time: thrown up, it slows down and arrives at rest, a fall seen backwards. */
export const risen = (u: number): number => 1 - (1 - clamp(u, 0, 1)) ** 2;

export function placeOf(s: SurfaceScene) {
  const k = clamp(s.ink.width / 500, 0.62, 1.3);
  const right = s.ink.left + s.ink.width;
  const water = s.ink.top + s.ink.height + (s.phone ? 12 : 13) * k;
  // On wide screens the picture begins further right: the rock has to reach it, also where it stands back.
  const edge = s.phone ? s.width + 500 : Math.max(right + 74 * k, s.still.left + 58 * k);
  const path = s.phone ? water : Math.max(water + 40, s.still.top + PATH * s.still.height);
  const roof = (s.phone ? 24 : 62) * k;
  // `begun`: how far each has come (seconds) when the cave first comes to rest, the picture one sees most.
  const make = (x: number, from: number, to: number, r: number, every: number, begun: number): Source => ({ x, water: water + from * k, roof: roof + to * k, r: r * k, every, shift: begun - STILL_AT + every * 3 });
  const [l, w] = [s.ink.left, s.ink.width];
  const hole = s.phone ? { x: s.still.left + BOY * s.still.width, y: s.still.top + 0.44 * s.still.height, w: 0.40 * s.width, h: 0.43 * s.still.height } : { x: 0, y: 0, w: 1, h: 1 };
  if (s.phone) {
    const near = [make(0.045 * s.width, 120, 90, 7, 5.1, 0.6), make(0.955 * s.width, 96, 60, 8, 4.6, 1.1), make(0.7 * s.width, 190, 30, 7, 5.6, 4.9), make(0.26 * s.width, 200, 24, 7, 4.9, 4.6)];
    const far = [make(l + GAPS[0] * w, 5, 34, 5, 4.7, 0.75), make(l + GAPS[1] * w, 8, 8, 5, 5.3, 4.75), make(l + GAPS[2] * w, 6, 26, 5, 5.9, 1.25)];
    return { k, right, water, edge, path, roof, ceiling: s.width + 900, sources: [...far, ...near], lamp: { x: 0.885 * s.width, y: s.ink.top - 62 * k }, hole };
  }
  const sources = [
    make(l + GAPS[0] * w, 5, 44, 5.6, 4.7, 0.75), make(l + GAPS[1] * w, 8, 96, 5.6, 5.3, 4.75), make(l + GAPS[2] * w, 6, 60, 5.6, 5.9, 1.25),
    make(right + 40 * k, 92, 74, 9.5, 5.1, 0.42), make(right + 118 * k, 132, 40, 11, 4.6, 0.95), make(right + 176 * k, 148, 8, 9, 5.6, 4.9),
    make(right + 246 * k, 150, -16, 9.5, 4.9, 1.6),
  ];
  return { k, right, water, edge, path, roof, ceiling: edge + 326 * k, sources, lamp: { x: edge - 8 * k, y: s.ink.top - 46 * k }, hole };
}

function play({ scene: s, field, bits, time, rng }: Stage): Play {
  const at = placeOf(s);
  const { k } = at;
  /** The cave's own time, how fast it runs, and from where on it can be turned back. */
  let [t, rate, base, until, clock] = [0, 0, 0, 0, 0];
  let lifts: Lift[] = [];
  let way: { t: number; x: number; y: number }[] = [];
  const lamp = { x: at.lamp.x, y: at.lamp.y, vx: 0, swing: 0, spin: 0, much: 1 };
  let goal: Point = at.lamp;
  let seen = pointer.moves;
  let back: { from: number; to: number; at: number } | null = null;
  /** 1: the R as it is, -1: turned round. */
  let flip = 0;

  const wake = (seconds: number) => (until = Math.max(until, clock + seconds));
  const lead = (x: number, y: number) => {
    // It stays above the water, whatever the hand does.
    goal = { x: clamp(x, 16 * k, Math.min(s.width - 16, at.ceiling + 60 * k)), y: clamp(y, at.roof + 74 * k, at.water - 40 * k) };
  };
  const home = () => (goal = at.lamp);
  const lift = (l: Lift) => {
    lifts.push(l);
    if (lifts.length > 520) lifts.splice(0, lifts.length - 520);
  };
  /** The nearest water under a point that no text lies on. */
  const poolAt = (x: number, y: number): Point => {
    const shore = x > at.edge ? at.path : at.water;
    return { x, y: clamp(y, shore + 6 * k, s.height - 34 * k) };
  };
  /** What came after `t` has not happened. */
  const forget = () => {
    lifts = lifts.filter((l) => l.t <= t);
    way = way.filter((p) => p.t <= t);
    const { data } = field;
    for (let i = 0; i < data.length; i += 4) if (data[i] !== 0 && data[i + 2] >= t - 0.01) data[i] = data[i + 1] = data[i + 2] = data[i + 3] = 0;
    field.dirty = { from: 0, to: field.rows - 1 };
  };
  const forward = () => {
    if (!back) return;
    back = null;
    rate = 0.6;
    forget();
  };
  const spray = (x: number, y: number, n: number, wide: number, delay = 0) => {
    for (let i = 0; i < n; i++) {
      const a = (rng() - 0.5) * 2;
      lift({ t: t + delay + rng() * 0.35, x: x + a * wide, y: y + (rng() - 0.5) * wide * 0.35, high: (60 + 170 * rng()) * k * (1 - 0.5 * Math.abs(a)), long: 0.8 + 0.6 * rng(), r: (1.3 + 2.4 * rng() ** 2) * k, ring: 0 });
    }
  };

  const lampAt = (when: number): Point => {
    if (!way.length || when <= way[0].t) return way[0] ?? lamp;
    let i = way.length - 1;
    while (i > 0 && way[i - 1].t > when) i--;
    const [a, b] = [way[Math.max(0, i - 1)], way[i]];
    const u = clamp((when - a.t) / Math.max(1e-3, b.t - a.t), 0, 1);
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
  };

  return {
    stroke: ({ from, to, speed }) => {
      forward();
      wake(2.6);
      lead(to.x, to.y);
      const wide = (30 + 12 * Math.min(1, speed / 1800)) * k;
      field.stroke(from.x, from.y, to.x, to.y, wide, 9);
      // Every mark remembers when it was made.
      const long = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
      const { cell, cols, rows, data } = field;
      const reach = Math.ceil((wide * 1.2) / cell);
      for (let d = 0; d <= long; d += cell) {
        const [i0, j0] = [Math.round((from.x + ((to.x - from.x) * d) / long) / cell), Math.round((from.y + ((to.y - from.y) * d) / long) / cell)];
        for (let j = Math.max(0, j0 - reach); j <= Math.min(rows - 1, j0 + reach); j++)
          for (let i = Math.max(0, i0 - reach); i <= Math.min(cols - 1, i0 + reach); i++) data[(j * cols + i) * 4 + 2] = t;
      }
      const n = Math.min(14, 1 + Math.floor(long / (17 * k)));
      for (let i = 0; i < n; i++) if (rng() < 0.75) spray(from.x + ((to.x - from.x) * (i + rng())) / n, from.y + ((to.y - from.y) * (i + rng())) / n, 1, 12 * k);
      if (to.y > at.water && rng() < 0.3) lift({ t: t + 0.5, x: to.x, y: to.y, high: 40 * k, long: 0.8, r: 2 * k, ring: 0.7 });
    },
    click: (go, x, y) => {
      forward();
      wake(3.4);
      if (go === 1) {
        // The rings run together under the hand, and what they gather leaps to the roof.
        const p = poolAt(x, Math.max(y, at.water));
        lift({ t: t + 0.75, x: p.x, y: p.y, high: p.y - at.roof - 40 * k, long: 1.25, r: 8 * k, ring: 1.5 });
        spray(p.x, p.y, 16, 26 * k, 0.62);
        spray(x, y, 16, 34 * k);
      } else if (go === 2) {
        // The whole pool gives its water back, from the hand outwards.
        for (let i = 0; i < 22; i++) {
          const px = (0.03 + (0.97 * (i + 0.6 * rng())) / 22) * Math.min(s.width, at.ceiling);
          const p = poolAt(px, at.water + (8 + 150 * rng()) * k);
          const delay = 0.12 + (Math.abs(px - x) / s.width) * 1.5;
          lift({ t: t + delay, x: p.x, y: p.y, high: p.y - (at.roof + 30 * k * rng()), long: 1.2 + 0.5 * rng(), r: (3 + 4 * rng()) * k, ring: 1 });
          spray(p.x, p.y, 3, 12 * k, delay);
        }
        spray(x, y, 14, 30 * k);
      } else {
        // Time turns round: all of it is played backwards, and with it everything that ever rose falls down again.
        const span = Math.max(5.2, Math.min(15, t - base));
        for (let i = 0; i < 230; i++) {
          const p = poolAt(rng() * Math.min(s.width, at.ceiling), at.water + (4 + 165 * rng() ** 1.3) * k);
          const long = 1 + 0.4 * rng();
          lift({ t: t - long - 0.1 - rng() * (span - long - 0.7), x: p.x, y: p.y, high: p.y - at.roof - 20 * k * rng(), long, r: (1.7 + 3.4 * rng() ** 2) * k, ring: rng() < 0.45 ? 1.25 : 0 });
        }
        if (!way.length) way.push({ t: t - 0.01, x: lamp.x, y: lamp.y });
        way.unshift({ t: Math.min(t - span, way[0].t) - 0.01, x: at.lamp.x, y: at.lamp.y });
        back = { from: t, to: t - span, at: clock };
        time.over(0.45, (u) => (flip = Math.max(flip, u)));
        time.over(0.55, (u) => (flip = 1 - u), 2.9);
      }
    },
    alone: () => {
      wake(3.6);
      lamp.spin += (rng() < 0.5 ? -1 : 1) * 0.5;
    },
    step: (dt) => {
      clock += dt;
      if (pointer.moves !== seen) {
        seen = pointer.moves;
        if (!back) {
          if (pointer.here) lead(pointer.x, pointer.y);
          else home();
          wake(1.3);
        }
      }
      const was = { x: lamp.x, y: lamp.y };
      if (back) {
        const u = clamp((clock - back.at) / 3.1, 0, 1);
        t = back.from + (back.to - back.from) * (u * u * (3 - 2 * u));
        const p = lampAt(t);
        lamp.x += (p.x - lamp.x) * (1 - Math.exp(-dt * 30));
        lamp.y += (p.y - lamp.y) * (1 - Math.exp(-dt * 30));
        if (u >= 1) {
          forward();
          base = t;
          way = [];
          rate = 0;
          goal = at.lamp;
          time.after(0.7, () => wake(2.2));
        }
      } else {
        rate += ((clock < until ? 1 : 0) - rate) * (1 - Math.exp(-dt * (clock < until ? 7 : 1.7)));
        if (clock >= until && rate < 0.012) rate = 0;
        t += rate * dt;
        const e = 1 - Math.exp(-dt * 9);
        lamp.x += (goal.x - lamp.x) * e;
        lamp.y += (goal.y - lamp.y) * e;
        if (Math.hypot(lamp.x - was.x, lamp.y - was.y) > 0.4) {
          way.push({ t, x: lamp.x, y: lamp.y });
          if (way.length > 1400) way.splice(0, 200);
        }
      }
      // It swings on its wire.
      const v = (lamp.x - was.x) / Math.max(dt, 1e-3);
      lamp.spin += (-(v - lamp.vx) * 0.0016 - lamp.swing * 46 * dt - lamp.spin * 2.1 * dt);
      lamp.vx = v;
      lamp.swing = clamp(lamp.swing + lamp.spin * dt, -0.6, 0.6);
      const calm = Math.abs(lamp.swing) < 0.004 && Math.abs(lamp.spin) < 0.02;
      if (calm) lamp.swing = lamp.spin = 0;
      const old = t - 12;
      if (!back && lifts.length && lifts[0].t < old - 8) lifts = lifts.filter((l) => l.t > old - 8);
      bits.list = lifts.flatMap((l, i): Bit[] => {
        const u = (t - l.t) / l.long;
        if (u <= 0 || u >= 1) return [];
        const speed = (2 * l.high * (1 - u)) / l.long;
        const cold = smoothstep(at.edge - 60, at.edge + 160, l.x);
        return [{ kind: "drop", x: l.x, y: l.y - l.high * risen(u), vx: 0, vy: back ? speed * 3 : speed, r: l.r, turn: 0, spin: 0, color: back ? [0.9, 0.86, 0.8] : [0.8 - 0.25 * cold, 0.68 + 0.05 * cold, 0.54 + 0.2 * cold], age: 0, life: Math.min(back ? 0.5 : 0.8, (1 - u) * 3), lies: true, seed: (i * 0.37) % 1 }];
      });
      return back !== null || rate > 0 || clock < until || !calm || Math.hypot(goal.x - lamp.x, goal.y - lamp.y) > 0.5;
    },
    values: () => {
      const rings: number[][] = [];
      const ring = (x: number, y: number, left: number, much: number, fast: number) => {
        if (left > 0 && left < RINGS) rings.push([x, y, left * 62 * k * fast, much * Math.exp(-left * 1.15) * smoothstep(RINGS, RINGS - 0.7, left)]);
      };
      const drops = at.sources.map((o) => {
        const u = (((t + o.shift) % o.every) + o.every) % o.every;
        const deep = 0.6 + 0.5 * smoothstep(at.water, s.height, o.water);
        ring(o.x, o.water, o.every - u, 1.1, deep);
        ring(o.x, o.water, o.every - u + 0.42, 0.7, deep);
        const h = o.water - o.roof - o.r;
        const g = clamp(u / RISE, 0, 1);
        const melt = 1 - smoothstep(RISE, RISE + HANG, u);
        return { at: [o.x, o.water - h * risen(g), o.r * (0.45 + 0.55 * melt) * smoothstep(0, 0.1, u), u < RISE + HANG ? smoothstep(0, 0.25, melt) : 0], tall: 1 + 0.75 * (1 - g) };
      });
      for (const l of lifts) if (l.ring > 0) ring(l.x, l.y, l.t - t, l.ring, 0.7 + 0.6 * smoothstep(at.water, s.height, l.y));
      rings.sort((a, b) => b[3] - a[3]);
      while (rings.length < MOST_RINGS) rings.push([0, 0, 0, 0]);
      return {
        uK: k, uLampK: (s.phone ? 0.95 : 1.12) * k, uNow: t, uFlow: t, uFlip: Math.cos(Math.PI * flip * flip * (3 - 2 * flip)), uRoof: at.roof,
        uHole: [at.hole.x, at.hole.y, at.hole.w, at.hole.h],
        uPlace: [at.water, at.path, at.edge, at.ceiling], uLamp: [lamp.x, lamp.y, lamp.swing, lamp.much],
        uDrop: drops.flatMap((o) => o.at), uTall: drops.map((o) => o.tall), uTip: at.sources.flatMap((o) => [o.x, o.roof, 0.72 + 0.4 * ((o.shift * 7) % 1)]),
        uRing: rings.slice(0, MOST_RINGS).flat(),
      };
    },
  };
}

export const CAVE_DRIP: SurfaceSpec = {
  id: "cave-drip",
  picture: "75HgaphatW0PDI3XIHQWZUpbhn6",
  people: [[0.494, 0.602], [0.512, 0.605], [0.511, 0.64], [0.52, 0.67], [0.523, 0.735], [0.515, 0.78], [0.508, 0.83], [0.49, 0.81], [0.488, 0.735], [0.481, 0.73], [0.483, 0.66], [0.495, 0.64]],
  material: CAVE_MATERIAL,
  uniforms: {
    uK: "float", uLampK: "float", uNow: "float", uFlow: "float", uFlip: "float", uRoof: "float", uPlace: "vec4", uHole: "vec4", uLamp: "vec4",
    uDrop: `vec4[${MOST_DROPS}]`, uTall: `float[${MOST_DROPS}]`, uTip: `vec3[${MOST_DROPS}]`, uRing: `vec4[${MOST_RINGS}]`,
  },
  letters: "mine", heal: 0, rim: 0, alone: [0.4, 22, 32], follow: true,
  play,
};
