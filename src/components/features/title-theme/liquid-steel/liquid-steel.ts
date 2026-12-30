/** Terminator 2: the title is liquid metal; it stands in a pool that mirrors the still, can be pushed, melts and gets up again. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { Beads, MOST_BEADS, STRAY } from "./beads";
import { poolEdge, Strays, TONGUES, type Tongue } from "./edge";
import { MATERIAL } from "./material";
import { Quicksilver } from "./quicksilver";

/** The lights in the metal go on wandering this long after the last thing that happened, s. */
const FLOWS_S = 2.4;

interface Shape {
  k: number;
  /** Waterline; right edge there and at the lower end; lower end. */
  pool: readonly [number, number, number, number];
  /** Left end, corner, far shore. */
  end: readonly [number, number, number];
  /** Right end of the smoke that goes on to the left; 0 = none. */
  side: number;
}

/** Beside the title there is room as far as the motorcycle; where the title stands on it, only a puddle at its feet. */
export function shapeOf(s: SurfaceScene): Shape {
  const k = s.ink.width / 620;
  const water = s.ink.top + s.ink.height - 1.5 * k;
  const right = s.ink.left + s.ink.width;
  if (s.phone) return { k, pool: [water, s.width + 90, s.width + 90, s.height + 90], end: [-90, 30, water - 9 * k], side: 0 };
  const people = Math.min(...s.people.map((p) => p.x));
  if (people < right) return { k, pool: [water, right + 26 * k, right + 26 * k, water + 25 * k], end: [s.ink.left - 26 * k, 14 * k, water - 9 * k], side: 0 };
  return { k, pool: [water, Math.min(right + 60 * k, people - 30), s.still.left + s.still.width * 0.3, s.height + 90], end: [-90, 40 * k, water - 12 * k], side: s.still.left + s.still.width * 0.225 };
}

function play(stage: Stage): Play {
  const { scene: s, field, bits, time, rng, toLetters, toPeople } = stage;
  const { k, pool, end, side } = shapeOf(s);
  const [water, right, low, bottom] = pool;
  const { left, top, width } = s.ink;
  const depth = Math.min(bottom, s.height);
  const at = (down: number) => water + (depth - water) * down;
  const bare = poolEdge(pool, k, []);
  const tongues: Tongue[] = (side ? ([[0.4, 24, 25], [0.8, 50, 32]] as const) : ([[0.4, 0, 1], [0.7, 0, 1]] as const)).map(([down, out, half]) => {
    let far = out * k;
    while (far > 0 && toPeople(bare(at(down)) + far, at(down)) < 34 * k) far = Math.max(0, far - 4);
    return [at(down), far, half * k];
  });
  const edge = poolEdge(pool, k, tongues);
  const metal = new Quicksilver(field, { left: Math.max(0, end[0]) - 20 * k, top: top - 40 * k, right: Math.max(right, low) + 30 * k, bottom: depth }, end[2]);
  const ring = (x: number, y: number, r: number, much: number, apart = 0) => metal.splash(x, y, r, much, apart);
  const spots = side ? ([[0.24, 22, 3.6], [0.36, 30, 6.5], [0.52, 40, 4.6], [0.7, 30, 8.5], [0.86, 34, 5.2]] as const).map(([down, far, r]) => [at(down), far * k, r * k] as const)
    .filter(([y, far, r]) => toPeople(edge(y) + far, y) > r + 8) : [];
  const strays = new Strays(rng, k, spots, edge, (x, y, r) => ring(x - 6 * k, y, 12 * k + r, 3.5));
  const beads = new Beads(rng, Math.max(0.62, k), { top: water, bottom: depth, edge }, (b) => ring(b.x, b.ground, (12 + b.size * 1.5) * Math.max(0.7, k), -clamp(b.vy / 60, 2, 9)));
  const gather = { x: 0, y: 0, r: 1, much: 0 };
  let flow = 40 * rng();
  let pace = 0;
  let until = stage.now();
  let melt = 0;
  let rise = 1;
  let act = 0;
  let owed = 0;

  const awake = (more = FLOWS_S) => (until = Math.max(until, stage.now() + more));
  /** Not on the people; on the phone and where the title stands on them the metal itself can be touched all the same. */
  const free = (x: number, y: number) => toPeople(x, y) > 16 || (s.phone ? y > top - 14 : !side && toLetters(x, y) < 26 * k);
  const spray = (x: number, y: number, n: number, speed: number, angle: number, spread: number) =>
    bits.throw({ kind: "drop", n, x, y, wide: 7 * k, size: [0.9, 2.6], speed: speed * k, angle, spread, color: [0.62, 0.76, 0.84], life: 1.2 });
  /** The nearest place that is not the picture's. */
  const here = (x: number, y: number) => ({ x: Math.min(x, free(x, y) ? s.width : (y > water ? edge(y) : right) - 20 * k), y });

  return {
    stroke: ({ from, to, speed }) => {
      awake();
      if (!free(to.x, to.y)) return;
      const quick = Math.min(1, speed / 2200);
      const under = to.y > water;
      metal.hand(from.x, from.y, to.x, to.y, (under ? 30 : 34) * Math.max(0.72, k), under ? 0.3 : 0.7 + 0.6 * quick, (under ? 9 : 5 + 10 * quick) * Math.max(0.7, k));
      owed += Math.hypot(to.x - from.x, to.y - from.y);
      const inLetters = toLetters(to.x, to.y) < 5 * k;
      if (owed < (inLetters ? 20 : 44) * k) return;
      owed = 0;
      const [ux, uy] = [(to.x - from.x) / (Math.hypot(to.x - from.x, to.y - from.y) || 1), (to.y - from.y) / (Math.hypot(to.x - from.x, to.y - from.y) || 1)];
      if (under) {
        if (quick > 0.25) beads.add(to.x, to.y - 4, between(rng, 3, 6), ux * speed * 0.22 + between(rng, -40, 40), -between(rng, 160, 330) * k);
      } else if (inLetters) beads.add(to.x, to.y, between(rng, 3.5, 8), ux * Math.min(speed, 1600) * 0.3 * k, uy * Math.min(speed, 1600) * 0.2 * k - 130 * k, 0.05);
      // Through the air the hand draws a string of it behind.
      else beads.add(to.x, to.y, between(rng, 4, 7.5), ux * 60 * k, 0, 0.2 + 0.15 * rng());
    },
    click: (go, cx, cy) => {
      const { x, y } = here(cx, cy);
      awake(3);
      if (go === 1) {
        // A blow: it gives way all round, a crown of drops flies up.
        ring(x, y, 44 * k, -20 * Math.max(0.7, k), 1.1);
        time.after(0.1, () => ring(x, y, 34 * k, 13));
        for (let i = 0; i < 8; i++) {
          const a = -Math.PI / 2 + (i / 7 - 0.5) * 2.3 + between(rng, -0.1, 0.1);
          const v = between(rng, 330, 620) * k;
          beads.add(x + Math.cos(a) * 14 * k, y + Math.sin(a) * 10 * k, between(rng, 3, 9), Math.cos(a) * v, Math.sin(a) * v);
        }
        spray(x, y, 16, 420, -Math.PI / 2, 1.3);
        if (y < water) time.after(0.12, () => ring(x, water + 16 * k, 40 * k, -10));
      } else if (go === 2) {
        // It runs together to one heavy lump, and parts again.
        Object.assign(gather, { x, y: Math.min(y, water - 26 * k), r: 118 * k });
        const mine = ++act;
        ring(x, gather.y, 110 * k, 3, -0.75);
        time.over(1.9, (t) => {
          if (act === mine) gather.much = t >= 1 ? 0 : Math.min(1, t * 4.5) ** 0.7 * (1 - clamp((t - 0.5) * 2, 0, 1) ** 2);
        });
        time.after(0.9, () => ring(x, water + 22 * k, 60 * k, 12, 0.35));
        for (let i = 0; i < 3; i++) time.after(0.35 + i * 0.2, () => beads.add(x + (i - 1) * 40 * k, water + 3, between(rng, 7, 13), (i - 1) * 50 * k, -between(rng, 330, 520) * k));
      } else {
        // All of it melts and lies there, flat; then the title rises out of the pool.
        const mine = ++act;
        const on = (run: (t: number) => void) => (t = 0) => {
          if (act === mine) run(t);
        };
        gather.much = 0;
        awake(5.6);
        ring(x, y, 40 * k, -12);
        time.over(1.35, on((t) => (melt = t * t * (1.6 - 0.6 * t))));
        for (let i = 0; i < 9; i++) time.after(0.3 + i * 0.1, on(() => ring(left + width * rng(), water + between(rng, 4, 30) * k, 34 * k, between(rng, 4, 9))));
        time.after(1.4, on(() => {
          [melt, rise] = [0, 0];
        }));
        time.over(1.5, on((t) => {
          const u = 1 - t;
          rise = 1 - u * u * u * (1 + 0.9 * Math.sin(t * 7));
        }), 1.95);
        for (let i = 0; i < 12; i++) {
          time.after(2 + i * 0.085, on(() => {
            const at = left + width * rng();
            ring(at, water + 10 * k, 36 * k, i % 2 ? 7 : -7);
            if (i % 3 === 0) beads.add(at, water - 20 * k, between(rng, 3, 6), between(rng, -60, 60) * k, 0, 0.1);
          }));
        }
        time.after(3.3, on(() => ring(left + width / 2, top + s.ink.height / 2, 260 * k, 2.5, 0.12)));
      }
    },
    alone: (turn) => {
      // A swell runs through the title as if it breathed, and lets a heavy drop go at the end.
      awake(3);
      const back = turn % 2 === 0;
      let last = -1;
      time.over(1.35, (t) => {
        const n = Math.floor(t * 22);
        if (n === last) return;
        last = n;
        const x = left + width * (back ? 1 - t : t);
        ring(x, top + s.ink.height * 0.5, 62 * k, 2.5, 0.1);
        ring(x, water + 14 * k, 34 * k, 3.4);
      });
      time.after(1.2, () => {
        const x = left + width * (back ? 0.03 : 0.985);
        beads.add(x, water - s.ink.height * 0.45, 10, 0, 0, 0.12);
        beads.add(x + (back ? 26 : -30) * k, water - s.ink.height * 0.3, 5, 0, 0, 0.3);
      });
    },
    step: (dt) => {
      const still = stage.now() > until;
      pace += ((still ? 0 : 1) - pace) * (1 - Math.exp(-dt * (still ? 2.2 : 4)));
      if (still && pace < 0.02) pace = 0;
      flow += pace * dt;
      const moves = metal.step(dt);
      const hops = strays.step(dt, pace);
      return beads.step(dt) || hops || moves || pace > 0;
    },
    values: () => ({
      uK: k, uPool: pool, uEnd: end, uSide: side, uSideOn: side > 0 ? 1 : 0, uLane: left + width + 6 * k, uFlow: flow,
      uMelt: melt, uRise: rise, uGather: [gather.x, gather.y, gather.r, gather.much], uTongues: tongues.flatMap((t) => [...t, 0]), uBeads: beads.values(strays.values()), uLoose: beads.list.length + strays.list.length,
    }),
  };
}

export const LIQUID_STEEL: SurfaceSpec = {
  id: "liquid-steel", picture: "izkMjmhauFx9DjoBQqM5sM5WAwE",
  people: [
    [0.225, 0.66], [0.235, 0.4], [0.29, 0.38], [0.33, 0.5], [0.42, 0.45], [0.395, 0.06], [0.42, 0.06], [0.47, 0.5], [0.55, 0.4], [0.6, 0.2], [0.61, 0.06],
    [0.665, 0.02], [0.72, 0.1], [0.72, 0.25], [0.78, 0.33], [0.85, 0.56], [0.88, 0.8], [0.84, 1.02], [0.31, 1.02], [0.33, 0.75], [0.3, 0.68],
  ],
  material: MATERIAL,
  uniforms: {
    uK: "float", uPool: "vec4", uEnd: "vec3", uSide: "float", uSideOn: "float", uLane: "float", uFlow: "float", uMelt: "float", uRise: "float",
    uGather: "vec4", uTongues: `vec4[${TONGUES}]`, uBeads: `vec4[${MOST_BEADS + STRAY}]`, uLoose: "float",
  },
  letters: "mine", heal: 0, rim: 0, alone: [0.4, 21, 32],
  area: (s) => {
    const { k, pool, side } = shapeOf(s);
    if (s.phone) return { left: 0, top: Math.max(0, s.ink.top - 60), width: s.width, height: s.height };
    return { left: 0, top: 0, width: side ? Math.max(pool[1], pool[2], side + 50) + 60 * k : s.width, height: s.height };
  },
  play,
};
