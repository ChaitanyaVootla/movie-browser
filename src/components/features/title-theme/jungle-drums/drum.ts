/** The drum: how it stands in this hero, what a blow does to skin, title and all that lies on it, what answers from the jungle. The look is in drum.glsl.ts. */
import { clamp, type Rect } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import type { Move } from "../nailed-door/aside";
import { goesOn } from "../night-shutters/wide-land.glsl";
import { DRUM_MATERIAL } from "./drum.glsl";

/** In the still, shares: the torch, and the group's left and right end. */
const TORCH = { x: 0.18, y: 0.225 };
const [FIRST, LAST] = [0.28, 0.985];
/** What goes on to the left on wide pages: up to the torch, there is only one. */
const LEAVES = [0, 0.15] as const;
/** Eight leaves, four seeds. */
export const THINGS = 12;
const BLOWS = 4;
const QUIET = 1.7;

/** The four stand right of the drum; on a tablet they are smaller and behind it. */
export const groupBehind = (hero: { width: number; height: number }, still: Rect, titleRight: number): Move => {
  if (hero.width - titleRight > 620) return { left: Math.max(still.left, titleRight + 130 - FIRST * still.width), top: still.top, scale: 1 };
  const scale = clamp((hero.width * 0.52) / (still.width * (LAST - FIRST)), 0.4, 1);
  return { left: hero.width - 8 - LAST * still.width * scale, top: still.top, scale };
};

export function drumOf(s: SurfaceScene) {
  const foot = s.ink.top + s.ink.height;
  const S = s.phone ? 0.6 : clamp(s.height / 540, 0.9, 1.3);
  const small = !s.phone && s.still.top + s.still.height < s.height - 40;
  const words = s.texts.filter((t) => t.top > foot - 4);
  const said = Math.min(...words.map((t) => t.top), s.height);
  // The title stands on the skin a little before its middle.
  const rx = s.phone ? s.width * 0.53 : s.ink.width / 2 + 76 * S;
  const ry = s.phone ? 27 : 54 * S;
  const cx = s.phone ? s.width / 2 : s.ink.left + s.ink.width / 2 + 2;
  const base = foot - (s.phone ? 1 : 2);
  const cy = base - ry * 0.46;
  const torch = { x: s.still.left + TORCH.x * s.still.width, y: s.still.top + TORCH.y * s.still.height };
  const edge: [number, number, number, number] = s.phone
    ? [-2, -1, s.still.height * 0.55, s.still.height * 0.92]
    : small
      ? [s.still.left + 10, s.still.left + 0.25 * s.still.width, s.still.top + s.still.height * 0.8, s.still.top + s.still.height - 3]
      : [s.still.left + 0.19 * s.still.width, s.still.left + 0.37 * s.still.width, s.height * 8, s.height * 9];
  const union = (list: Rect[]): [number, number, number, number] => {
    const [l, t, r, b] = [Math.min(...list.map((q) => q.left)), Math.min(...list.map((q) => q.top)), Math.max(...list.map((q) => q.left + q.width)), Math.max(...list.map((q) => q.top + q.height))];
    return list.length ? [(l + r) / 2, (t + b) / 2, (r - l) / 2, (b - t) / 2] : [0, s.height * 3, 1, 1];
  };
  const cut = said + 48;
  const shades = [...union(words.filter((t) => t.top < cut)), ...union(words.filter((t) => t.top >= cut))];
  return { S, cx, cy, rx, ry, base, torch, edge, shades, small };
}

/** The place on the skin (unit disc) that a finger at x, y strikes; beside the drum the nearest. */
export function onSkin(d: { cx: number; cy: number; rx: number; ry: number }, x: number, y: number): { x: number; y: number } {
  // High up on the title is still "on the drum": it is struck where that would stand.
  const [ux, uy] = [(x - d.cx) / d.rx, clamp((y - d.cy) / (d.ry * 2.4), -0.8, 0.8)];
  const r = Math.hypot(ux, uy);
  return r > 0.88 ? { x: (ux / r) * 0.88, y: (uy / r) * 0.88 } : { x: ux, y: uy };
}

interface Thing {
  /** On the skin, unit disc; how high over it, css px. */
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  turn: number;
  spin: number;
}

const DUST = [0.86, 0.68, 0.44] as const;
const DEW = [0.85, 0.8, 0.62] as const;

function play({ scene: s, bits, time, rng }: Stage): Play {
  const d = drumOf(s);
  const { S } = d;
  const blows = Array.from({ length: BLOWS }, () => ({ x: 0, y: 0, age: 9, hard: 0 }));
  const title = { z: 0, v: 0, tilt: 0, w: 0 };
  const shake = { x: 0, y: 0, vx: 0, vy: 0 };
  const beast = { x: -900, there: 0, step: 0 };
  const vine = { grow: 0, hold: 0 };
  let [clock, torch, flare, next, busy] = [0, 1.15, 0, 0, 0];
  const palm = { x: 9, y: 9 };
  bits.floor = () => Infinity;
  // Most of it lies round the title's foot and at the rim.
  const things: Thing[] = Array.from({ length: THINGS }, (_, i) => {
    const a = i < 4 ? between(rng, 0.25, 1.25) + (i % 2) * 1.35 : between(rng, 0, 6.283);
    const r = i < 4 ? between(rng, 0.74, 0.9) : between(rng, 0.66, 0.9);
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, z: 0, vx: 0, vy: 0, vz: 0, turn: between(rng, 0, 6.283), spin: 0 };
  });

  const puff = (x: number, y: number, n: number, hard: number, wide: number) => {
    bits.throw({ kind: "puff", n, x, y, wide, size: [8 * S, 38 * S * (0.6 + 0.6 * hard)], speed: 95 * S * hard, angle: -Math.PI / 2, spread: 1.1, color: DUST, life: 1.5 });
    bits.throw({ kind: "crumb", n: n * 3, x, y, wide: wide * 0.8, size: [0.7, 2 * S], speed: 340 * S * hard, angle: -Math.PI / 2, spread: 0.7, color: DUST, life: 0.7 });
    if (hard > 0.5) bits.throw({ kind: "drop", n: n * 2, x, y, wide: wide * 0.6, size: [0.9, 2.3 * S], speed: 430 * S * hard, angle: -Math.PI / 2, spread: 0.6, color: DEW, life: 0.8 });
  };
  /** One blow on the skin at x, y of the disc. */
  const beat = (x: number, y: number, hard: number, dust = true) => {
    const b = blows[next++ % BLOWS];
    Object.assign(b, { x, y, age: 0, hard });
    // In the middle it lifts the title straight up; at the side it tips it.
    const r = Math.hypot(x, y);
    // It never leaves the picture: the higher it is, the less a blow gives it.
    const high = (8 + 50 * hard) * S * Math.min(1, hard * 2) * (1.1 - 0.45 * r);
    title.v = Math.max(title.v, Math.sqrt(2 * 1500 * S * Math.max(0, high - title.z)));
    title.w += x * hard * -1.15;
    shake.vy += 60 * hard * hard;
    for (const t of things) {
      const near = Math.exp(-Math.hypot(t.x - x, t.y - y) * 0.9);
      t.vz += (190 + 430 * hard) * S * Math.sqrt(hard) * near * between(rng, 0.7, 1.35);
      t.vx += between(rng, -0.35, 0.35) * hard + (t.x - x) * 0.25 * hard;
      t.vy += between(rng, -0.3, 0.3) * hard + (t.y - y) * 0.25 * hard;
      t.spin += between(rng, -9, 9) * hard;
    }
    if (dust) puff(d.cx + x * d.rx, d.cy + y * d.ry, Math.round(2 + 6 * hard), clamp(hard, 0.25, 1.2), (30 + 90 * hard) * S);
  };

  const step = (dt: number): boolean => {
    clock += dt;
    let moves = false;
    for (const b of blows) {
      if (b.hard === 0) continue;
      b.age += dt;
      if (b.age > QUIET) b.hard = 0;
      else moves = true;
    }
    const G = 1500 * S;
    if (title.z > 0 || title.v !== 0) {
      moves = true;
      title.v -= G * dt;
      title.z += title.v * dt;
      if (title.z <= 0) {
        const fell = -title.v;
        title.z = 0;
        title.v = fell > 130 * S ? fell * 0.3 : 0;
        if (fell > 210 * S) {
          // It comes down heavily: the skin answers.
          const b = blows[next++ % BLOWS];
          Object.assign(b, { x: 0, y: 0.4, age: 0, hard: clamp(fell / (1100 * S), 0.12, 0.5) });
          puff(d.cx, d.base, 3, 0.45, d.rx * 0.8);
        }
      }
    }
    title.w += (-title.tilt * 210 - title.w * (title.z > 0 ? 3 : 15)) * dt;
    title.tilt = clamp(title.tilt + title.w * dt, -0.12, 0.12);
    if (Math.abs(title.tilt) + Math.abs(title.w) * 0.1 > 0.0012) moves = true;
    else title.tilt = title.w = 0;

    for (const t of things) {
      if (t.z === 0 && t.vz === 0) continue;
      moves = true;
      t.vz -= G * 0.62 * dt;
      t.z += t.vz * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.turn += t.spin * dt;
      const r = Math.hypot(t.x, t.y);
      if (r > 0.92) [t.x, t.y, t.vx, t.vy] = [(t.x / r) * 0.92, (t.y / r) * 0.92, -t.vx * 0.4, -t.vy * 0.4];
      if (t.z > 0) continue;
      t.z = 0;
      const again = -t.vz * 0.26;
      [t.vz, t.vx, t.vy, t.spin] = again > 34 * S ? [again, t.vx * 0.5, t.vy * 0.5, t.spin * 0.5] : [0, 0, 0, 0];
    }

    shake.vx += (-shake.x * 900 - shake.vx * 15) * dt;
    shake.vy += (-shake.y * 900 - shake.vy * 15) * dt;
    shake.x += shake.vx * dt;
    shake.y += shake.vy * dt;
    if (Math.abs(shake.x) + Math.abs(shake.y) + (Math.abs(shake.vx) + Math.abs(shake.vy)) * 0.03 > 0.12) moves = true;
    else shake.x = shake.y = shake.vx = shake.vy = 0;

    flare = Math.max(0, flare - dt * 0.6);
    busy = Math.max(0, busy - dt);
    if (busy > 0) moves = true;
    const fire = 1.15 + (moves ? 0.07 * Math.sin(clock * 11) * Math.sin(clock * 4.3) : 0) - 0.42 * flare;
    torch += (fire - torch) * Math.min(1, dt * 9);
    if (Math.abs(torch - 1.15) > 0.004) moves = true;
    return moves;
  };

  /** What the drum has called. */
  const answer = () => {
    busy = 4.2;
    beat(0, 0.2, 0.9);
    [0.2, 0.42].forEach((t, i) => time.after(t, () => ((shake.vx += 40 + 40 * i), beat(-0.7, -0.4, 0.4 + 0.2 * i))));
    // It runs by behind the drum: four heavy steps.
    time.after(0.5, () => {
      const [a, b] = [-360 * S, d.torch.x + (s.phone ? 330 : 470) * S];
      time.over(1.25, (k) => {
        beast.x = a + (b - a) * k;
        beast.there = clamp(Math.min(k * 8, (1 - k) * 5), 0, 1);
        beast.step = k * 15;
        flare = Math.max(flare, 0.9 * Math.sin(Math.PI * k));
      });
    });
    [0.66, 0.92, 1.18, 1.44].forEach((t, i) =>
      time.after(t, () => {
        beat(-0.6 + 0.4 * i, between(rng, -0.4, 0.4), 1.15, false);
        shake.vx += (i % 2 ? -1 : 1) * 190;
        shake.vy += 170;
        puff(d.cx + (-0.7 + 0.45 * i) * d.rx, d.cy - d.ry * 0.7, 8, 1, 90 * S);
      }),
    );
    // Then the vines have it.
    time.after(1.62, () => {
      time.over(0.42, (k) => (vine.grow = 1 - (1 - k) ** 2.4));
      time.after(0.42, () => time.over(0.3, (k) => (vine.hold = k)));
      time.after(0.5, () => ((title.w += 0.5), (shake.vx += 60)));
      time.after(1.45, () =>
        time.over(0.75, (k) => {
          vine.grow = (1 - k * k) * 1;
          vine.hold = 1 - k;
          if (k === 1) vine.grow = vine.hold = 0;
        }),
      );
      time.after(2.05, () => beat(0.1, 0, 0.35));
    });
  };

  let way = 0;
  let pause = 0;
  return {
    stroke: ({ from, to, speed }) => {
      if (busy > 0) return;
      const u = onSkin(d, to.x, to.y);
      Object.assign(palm, u);
      // A hand that moves over it plays a roll: the faster, the harder.
      way += Math.hypot(to.x - from.x, to.y - from.y);
      const quick = clamp(speed / 1700, 0, 1);
      if (way > (74 - 20 * quick) * S && clock - pause > 0.055) {
        way = 0;
        pause = clock;
        beat(u.x, u.y, 0.16 + 0.62 * quick);
      }
    },
    click: (go, x, y) => {
      if (go === 3) return answer();
      const u = onSkin(d, x, y);
      beat(u.x, u.y, go === 1 ? 0.95 : 1.15);
    },
    alone: () => {
      // Far away, twice.
      beat(-0.15, 0.1, 0.42);
      time.after(0.36, () => beat(0.2, 0, 0.62));
    },
    step,
    values: () => ({
      uScale: S,
      uDrum: [d.cx, d.cy, d.rx, d.ry],
      uTitle: [title.z, title.tilt, d.base],
      uHit: blows.flatMap((b) => [b.x, b.y, b.age, b.hard]),
      uThing: things.flatMap((t) => [d.cx + t.x * d.rx, d.cy + t.y * d.ry, t.z, t.turn]),
      uPalm: [palm.x, palm.y],
      uTorch: [d.torch.x, d.torch.y, torch],
      uLow: s.phone || d.small ? 1 : 0, uGoes: goesOn(s.still, LEAVES, 0.4),
      uBeast: [beast.x, beast.there, beast.step],
      uVine: [vine.grow, vine.hold],
      uShake: [shake.x, shake.y],
      uWords: d.shades,
      uEdge: d.edge,
    }),
  };
}

export const DRUM: SurfaceSpec = {
  id: "jungle-drums",
  picture: "f40YfcL0acc05y6ER6LbnIItgw5",
  letters: "mine",
  heal: 0,
  rim: 0,
  alone: [0.4, 21, 32],
  follow: false,
  people: [[0.29, 0.5], [0.37, 0.24], [0.42, 0.17], [0.47, 0.24], [0.5, 0.26], [0.565, 0.22], [0.58, 0.08], [0.63, 0.1], [0.66, 0.26], [0.7, 0.24], [0.75, 0.18], [0.81, 0.27], [0.85, 0.2], [0.89, 0.15], [0.95, 0.3], [0.985, 0.6], [1, 0.8], [0.97, 1], [0.33, 1], [0.34, 0.66]],
  material: DRUM_MATERIAL,
  uniforms: {
    uScale: "float", uDrum: "vec4", uTitle: "vec3", uHit: `vec4[${BLOWS}]`, uThing: `vec4[${THINGS}]`, uPalm: "vec2", uTorch: "vec3", uLow: "float", uBeast: "vec3", uGoes: "vec3", uVine: "vec2", uShake: "vec2",
    uWords: "vec4[2]", uEdge: "vec4",
  },
  area: (s) => {
    const { edge } = drumOf(s);
    return s.phone ? { left: 0, top: edge[2] - 2, width: s.width, height: s.height - edge[2] + 2 } : edge[2] > s.height ? { left: 0, top: 0, width: edge[1] + 4, height: s.height } : { left: 0, top: 0, width: s.width, height: s.height };
  },
  play,
};
