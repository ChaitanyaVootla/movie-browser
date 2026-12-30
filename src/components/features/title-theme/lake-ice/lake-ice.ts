/** Eternal Sunshine of the Spotless Mind: clear lake ice that cracks under the hand, with a warm title frozen into it. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { MATERIAL, MOST_AIR, MOST_CRACKS } from "./ice.glsl";

/** Seconds a crack stays white, and until it has frozen shut again. */
const FRESH_S = 3;
const SHUT_S = 7.5;
/** Where the cracks of the picture meet, in shares of the still. */
const STAR = { x: 0.385, y: 0.71 };

interface Crack {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  born: number;
  much: number;
}

function play({ scene: s, field, bits, time, rng, now }: Stage): Play {
  const k = clamp(s.ink.width / 480, 0.62, 1.35);
  const cracks: Crack[] = Array.from({ length: MOST_CRACKS }, () => ({ ax: 0, ay: 0, bx: 0, by: 0, born: -99, much: 0 }));
  const air = Array.from({ length: MOST_AIR }, () => ({ x: 0, y: 0, r: 0 }));
  const blow = { r: 0, much: 0 };
  let [thaw, glow, sunny, next, ticking] = [0, 0, 1, 0, false];
  // All the texts under the title as one block: middle and half size. No snow lies on it.
  const below = s.texts.filter((r) => r.top > s.ink.top + s.ink.height * 0.5);
  const all = below.length ? below : [s.ink];
  const [l, t0] = [Math.min(...all.map((r) => r.left)), Math.min(...all.map((r) => r.top))];
  const [r0, b0] = [Math.max(...all.map((r) => r.left + r.width)), Math.max(...all.map((r) => r.top + r.height))];
  const block = [(l + r0) / 2, (t0 + b0) / 2, (r0 - l) / 2, (b0 - t0) / 2];
  bits.floor = () => Infinity;
  let line: Crack | null = null;
  let [cameFrom, side, toBranch] = [0, 1, 90];

  const strength = (c: Crack) => c.much * clamp((SHUT_S - (now() - c.born)) / (SHUT_S - FRESH_S), 0, 1);
  /** While any of them closes, a picture now and then is enough. */
  const tick = () => {
    ticking = cracks.some((c) => strength(c) > 0);
    if (ticking) time.after(0.08, tick);
  };
  const crack = (ax: number, ay: number, bx: number, by: number, much: number): Crack => {
    const c = cracks[next++ % MOST_CRACKS];
    Object.assign(c, { ax, ay, bx, by, much, born: now() });
    if (!ticking) time.after(0.08, tick);
    ticking = true;
    return c;
  };
  /** One that runs out from a point by itself. */
  const run = (x: number, y: number, angle: number, long: number, much: number, seconds: number, delay = 0) => {
    time.after(delay, () => {
      const c = crack(x, y, x, y, much);
      time.over(seconds, (t) => {
        const far = long * (1 - (1 - t) ** 2);
        [c.bx, c.by] = [x + Math.cos(angle) * far, y + Math.sin(angle) * far];
      });
    });
  };
  /** A long one in bends, with twigs. */
  const long = (from: { x: number; y: number }, to: { x: number; y: number }, parts: number, seconds: number, much: number) => {
    let [x, y] = [from.x, from.y];
    const straight = Math.atan2(to.y - from.y, to.x - from.x);
    for (let i = 1; i <= parts; i++) {
      const t = i / parts;
      const off = i === parts ? 0 : between(rng, -0.045, 0.045) * Math.hypot(to.x - from.x, to.y - from.y);
      const [nx, ny] = [from.x + (to.x - from.x) * t - Math.sin(straight) * off, from.y + (to.y - from.y) * t + Math.cos(straight) * off];
      const at = ((i - 1) / parts) * seconds;
      run(x, y, Math.atan2(ny - y, nx - x), Math.hypot(nx - x, ny - y), much * (1 - 0.35 * t), seconds / parts, at);
      if (i < parts && i % 2 === 1) run(nx, ny, straight + (i % 4 === 1 ? 0.75 : -0.8), between(rng, 60, 130) * k, much * 0.6, 0.25, at + seconds / parts);
      [x, y] = [nx, ny];
    }
  };
  const chips = (x: number, y: number, n: number, wide: number) =>
    bits.throw({ kind: "crumb", n, x, y, wide, size: [0.8, 3.2], speed: 170 * k, angle: -Math.PI / 2, spread: 1.4, color: [0.8, 0.9, 0.97] });
  const powder = (x: number, y: number, n: number, wide: number, angle = -Math.PI / 2, speed = 60) =>
    bits.throw({ kind: "puff", n, x, y, wide, size: [9 * k, 46 * k], speed: speed * k, angle, spread: 0.9, color: [0.8, 0.87, 0.95], life: 1.6 });

  return {
    stroke: ({ from, to, speed, way }) => {
      const angle = Math.atan2(to.y - from.y, to.x - from.x);
      field.stroke(from.x, from.y, to.x, to.y, 15 * k, 9);
      if (!line || way < cameFrom) {
        line = crack(from.x, from.y, to.x, to.y, 1);
        toBranch = way + 40 * k;
      }
      cameFrom = way;
      [line.bx, line.by] = [to.x, to.y];
      const fast = Math.min(1, speed / 1600);
      if (Math.hypot(line.bx - line.ax, line.by - line.ay) > (44 + 40 * fast) * k) line = crack(to.x, to.y, to.x, to.y, 1);
      if (way > toBranch) {
        toBranch = way + between(rng, 70, 130) * k * (1 + fast);
        side = -side;
        run(to.x, to.y, angle + side * between(rng, 0.45, 1.05), between(rng, 60, 130) * k * (1 + 0.8 * fast), 0.75, 0.22);
        chips(to.x, to.y, 3, 6);
      }
    },
    click: (go, x, y) => {
      line = null;
      if (go === 1) {
        // A star, like the one the two of them lie beside.
        const turn = rng() * 6.3;
        for (let i = 0; i < 8; i++) run(x, y, turn + i * 0.785 + between(rng, -0.22, 0.22), between(rng, 70, 230) * k, between(rng, 0.7, 1), 0.16);
        time.over(0.12, (t) => field.press(x, y, (6 + 14 * t) * k, 9));
        chips(x, y, 12, 10);
        powder(x, y, 10, 12 * k);
      } else if (go === 2) {
        // A breath under the ice: silver pockets that spread, slide along and shrink away.
        const ways = air.map((_, i) => ({ a: i * 2.4 + rng(), far: between(rng, 40, 210) * k * Math.sqrt((i + 1) / MOST_AIR), r: between(rng, 13, 34) * k, wob: rng() * 6.3 }));
        time.over(5.2, (t) => {
          const out = 1 - (1 - Math.min(1, t * 1.9)) ** 3;
          air.forEach((p, i) => {
            const w = ways[i];
            const swell = Math.min(1, t * 9) * clamp((1 - t) * (2.2 + i * 0.35), 0, 1);
            p.x = x + Math.cos(w.a) * w.far * out + Math.sin(t * 9 + w.wob) * 7 * k - t * 46 * k;
            p.y = y + Math.sin(w.a) * w.far * out * 0.62 + Math.cos(t * 7 + w.wob) * 6 * k - t * 26 * k;
            p.r = w.r * swell;
          });
        });
        for (let i = 0; i < 4; i++) run(x, y, i * 1.57 + rng(), between(rng, 40, 90) * k, 0.6, 0.2);
      } else {
        // The wind lays snow over the lake, from the top right as far as the texts; then the title thaws it by its own warmth.
        const far = s.width * 0.87 + s.height * 0.49 + 160 * k;
        blow.much = 1;
        glow = 1;
        thaw = 0;
        time.over(0.85, (t) => (blow.r = far * t ** 0.9));
        powder(x, y, 5, 24 * k, Math.PI * 0.85, 420);
        for (let i = 0; i < 9; i++) {
          const t = i / 9;
          time.after(0.04 + t * 0.6, () => powder(s.width * (0.95 - t * 0.85), s.height * between(rng, 0.02, 0.5), 9, 90 * k, Math.PI * 0.84, 420));
        }
        time.over(2.6, (t) => (thaw = t * t * 0.85 + 0.15 * t), 1.9);
        time.over(0.9, (t) => (glow = 1 - t), 2.5);
        time.over(1, (t) => (sunny = 1 + 0.5 * t * t), 2.6);
        time.over(1.6, (t) => (sunny = 1.5 - 0.5 * t), 3.6);
        time.after(5.3, () => (thaw = blow.r = blow.much = 0));
      }
    },
    alone: (turn) => {
      const star = s.phone ? { x: s.width * 0.96, y: s.ink.top - 26 * k } : { x: s.still.left + STAR.x * s.still.width, y: s.still.top + STAR.y * s.still.height };
      const to = turn % 2 === 1 ? { x: -30, y: s.ink.top + s.ink.height * (s.phone ? 1.02 : 0.52) } : { x: s.ink.left + s.ink.width * between(rng, 0.15, 0.6), y: -20 };
      long(star, to, 7, 0.55, 1);
      time.after(0.1, () => powder(star.x, star.y, 8, 20 * k));
    },
    values: () => ({
      uK: k, uBlock: block, uEye: [s.width * 0.5, s.height * 0.5, 820 * k], uThaw: thaw, uGlow: glow, uSunny: sunny,
      uEdge: s.phone ? [s.ink.top - 40 * k, 90 * k, 0, 0] : [s.still.left + 0.43 * s.still.width, 0.15 * s.still.width, s.still.left + 0.6 * s.still.width, 0.1 * s.still.width],
      uBlow: [blow.r, blow.much],
      uCrack: cracks.flatMap((c) => [c.ax, c.ay, c.bx, c.by]), uSplit: cracks.map(strength),
      uAir: air.flatMap((a) => [a.x, a.y, a.r]),
    }),
  };
}

export const LAKE_ICE: SurfaceSpec = {
  id: "lake-ice", picture: "bViUQBHLCoy8RI162oOIXjzCoZj",
  people: [[0.667, 0.11], [0.733, 0.065], [0.817, 0.088], [0.856, 0.077], [0.886, 0.15], [0.936, 0.255], [0.944, 0.395], [0.914, 0.52], [0.892, 0.655], [0.852, 0.83], [0.827, 1], [0.66, 0.99], [0.59, 0.885], [0.55, 0.83], [0.467, 0.8], [0.465, 0.765], [0.535, 0.66], [0.545, 0.565], [0.62, 0.39], [0.63, 0.28], [0.66, 0.17]],
  material: MATERIAL,
  uniforms: {
    uK: "float", uBlock: "vec4", uEye: "vec3", uEdge: "vec4", uThaw: "float", uGlow: "float", uSunny: "float", uBlow: "vec2",
    uCrack: `vec4[${MOST_CRACKS}]`, uSplit: `float[${MOST_CRACKS}]`, uAir: `vec3[${MOST_AIR}]`,
  },
  letters: "mine", heal: 6, rim: 0, alone: [0.4, 27, 38], follow: true, play,
};
