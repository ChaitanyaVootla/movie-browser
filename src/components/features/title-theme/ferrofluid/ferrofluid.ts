/** Venom: the black on his shoulder goes on as magnet oil, stands up in spikes round the title and follows the hand. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { Goo, MOST_BALLS, type Ball } from "./goo";
import { MATERIAL, MELT } from "./material";

/** Under every part of the title as high as its letters, then the arm to his shoulder. */
function homes(s: SurfaceScene, k: number, toLetters: Stage["toLetters"]): Ball[] {
  const out: Ball[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const x = s.ink.left + ((i + 0.5) / n) * s.ink.width;
    let [top, low] = [Infinity, -Infinity];
    for (let y = s.ink.top; y <= s.ink.top + s.ink.height; y += 3) {
      if (Math.min(toLetters(x - 8 * k, y), toLetters(x, y), toLetters(x + 8 * k, y)) > 0) continue;
      top = Math.min(top, y);
      low = Math.max(low, y);
    }
    if (low < top) continue;
    const r = clamp((low - top) / 2 + 8 * k, 28 * k, 68 * k);
    out.push({ x, y: top + r - 12 * k, r, proud: 1.2 });
    if (low - top > r * 2.2) out.push({ x, y: low - r + 8 * k, r, proud: 1.1 });
  }
  const shoulder = { x: s.still.left + 0.43 * s.still.width, y: s.still.top + 0.93 * s.still.height };
  const from = s.phone ? { x: s.ink.left + s.ink.width * 0.75, y: s.ink.top } : { x: s.ink.left + s.ink.width, y: s.ink.top + s.ink.height * 0.62 };
  const bend = s.phone ? { x: from.x + 20, y: (from.y + shoulder.y) / 2 } : { x: from.x + (shoulder.x - from.x) * 0.55, y: from.y + (shoulder.y - from.y) * 0.25 };
  const m = clamp(Math.round(Math.hypot(shoulder.x - from.x, shoulder.y - from.y) / (42 * k)), 5, 14);
  for (let i = 1; i <= m; i++) {
    const t = i / m;
    const q = (a: number, b: number, c: number) => a * (1 - t) ** 2 + 2 * b * t * (1 - t) + c * t * t;
    const r = (46 - 14 * Math.sin(Math.min(1, t * 1.3) * Math.PI) + 34 * t * t + 9 * Math.sin(i * 2.3)) * k;
    out.push({ x: q(from.x, bend.x, shoulder.x), y: q(from.y, bend.y, shoulder.y), r, proud: 0.9 });
  }
  return out;
}

function play(stage: Stage): Play {
  const { scene: s, field, bits, time, rng, toPeople, toLetters } = stage;
  const k = clamp(s.ink.width / 475, 0.55, 1.35);
  const goo = new Goo(homes(s, k, toLetters), k);
  const own = { x: 0, y: 0, r: 80 * k, much: 0 };
  const burst = { x: 0, y: 0, r: 62 * k, much: 0 };
  const ring = { x: 0, y: 0, r: 0, much: 0 };
  const take = { x: 0, y: 0, far: 0 };
  let shiver = 0;
  let swell = 0;
  const free = (x: number, y: number) => toPeople(x, y) > 10 || (s.phone && y > s.still.top + s.still.height - 50);
  const melt = MELT / k;
  const drops = (x: number, y: number, n: number, speed: number, wide: number) =>
    bits.throw({ kind: "drop", n, x, y, wide, size: [1.2 * k, 5.5 * k], speed, angle: -Math.PI / 2, spread: 1.5, color: [0.05, 0.07, 0.11] });
  /** A click in the open sky: the liquid jumps there. */
  const leap = (x: number, y: number, hold: number) => {
    const b = goo.nearest({ x, y });
    const far = Math.hypot(x - b.x, y - b.y);
    const n = Math.min(9, Math.max(2, Math.round(far / (30 * k))));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      time.after(0.16 * t, () => goo.pour(b.x + (x - b.x) * t, b.y + (y - b.y) * t - Math.sin(t * Math.PI) * 18 * k, (i === n ? 34 : 15) * k, hold - 0.1 * (1 - t)));
    }
  };
  return {
    stroke: ({ from, to, speed }) => {
      if (!free(to.x, to.y)) return;
      field.stroke(from.x, from.y, to.x, to.y, 30 * k, 10);
      goo.pour(from.x, from.y, (24 - 7 * Math.min(1, speed / 2600)) * k, 0.9);
      shiver = 1;
      if (rng() < 0.12) drops(to.x, to.y, 1, 160, 10);
    },
    click: (go, x, y) => {
      shiver = 1;
      if (go < 3 && goo.at(x, y, melt) > 6 && free(x, y)) leap(x, y, go === 1 ? 1.3 : 1.7);
      if (go === 1) {
        // A magnet knocks from behind: one tall crown that swings out.
        Object.assign(burst, { x, y });
        time.over(1.7, (t) => (burst.much = 2.6 * Math.exp(-t * 2.4) * (0.72 + 0.28 * Math.cos(t * 26)) * Math.min(1, t * 22) * (1 - t ** 4)));
        time.after(0.06, () => drops(x, y, 7, 420, 16 * k));
      } else if (go === 2) {
        Object.assign(ring, { x, y });
        time.over(1.5, (t) => {
          ring.r = 640 * k * t;
          ring.much = 2.2 * (1 - t) * Math.min(1, t * 14);
        });
      } else {
        // It takes the title: from the click outwards everything stands up, then it lets go and falls back.
        Object.assign(take, { x, y });
        const most = 1 + (s.ink.width + 60) / (260 * k);
        time.over(0.42, (t) => {
          take.far = most * t;
          swell = 26 * k * t * (2 - t);
        });
        for (const [at, n] of [[0.1, 16], [0.24, 14], [0.4, 12]] as const) time.after(at, () => drops(x + (rng() - 0.5) * 300 * k, y - 20 * k, n, 520, 90 * k));
        time.over(0.55, (t) => {
          take.far = most * (1 - t * t * (3 - 2 * t));
          swell = 26 * k * (1 - t);
          shiver = 1;
        }, 0.95);
      }
    },
    alone: () => {
      // Something under it moves from his shoulder through the title.
      const road = [goo.balls[goo.balls.length - 1], goo.balls[goo.balls.length - 3], ...goo.balls.slice(0, 9).reverse()];
      time.over(2.3, (t) => {
        const at = t * (road.length - 1);
        const i = Math.min(road.length - 2, Math.floor(at));
        own.x = road[i].x + (road[i + 1].x - road[i].x) * (at - i);
        own.y = road[i].y + (road[i + 1].y - road[i].y) * (at - i);
        own.much = 1.15 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.6 * (t >= 1 ? 0 : 1);
        shiver = Math.max(shiver, 0.6);
      });
    },
    step: (dt) => {
      shiver *= Math.exp(-dt * 2.2);
      return goo.step(dt) || shiver > 0.02;
    },
    values: () => ({
      uK: k, uCell: 23 * k, uMelt: melt, uTall: 34 * k,
      uBall: goo.numbers(swell),
      uMag: [own.x, own.y, own.r, own.much, burst.x, burst.y, burst.r, burst.much],
      uRing: [ring.x, ring.y, ring.r, ring.much], uTake: [take.x, take.y, take.far], uShiver: shiver,
      uFire: [s.still.left + 0.43 * s.still.width, s.still.top + 0.36 * s.still.height],
      uSky: [Math.max(0, s.still.left), s.still.top + s.still.height],
      uGlow: [s.ink.left + s.ink.width * 0.62, s.ink.top + s.ink.height * 0.3, s.ink.width * 0.85, s.ink.height * 1.1],
    }),
  };
}

export const FERROFLUID: SurfaceSpec = {
  id: "ferrofluid", picture: "mUBsvochQCt4r0ezwEC1j2JIafp",
  people: [[0.29, 1], [0.36, 0.91], [0.44, 0.81], [0.43, 0.75], [0.5, 0.74], [0.555, 0.67], [0.5, 0.4], [0.485, 0.3], [0.515, 0.13], [0.6, 0.04], [0.7, 0.0], [0.8, 0.06], [0.86, 0.4], [0.9, 0.72], [1, 0.85], [1, 1]],
  material: MATERIAL,
  uniforms: {
    uK: "float", uCell: "float", uMelt: "float", uTall: "float", uShiver: "float", uBall: `vec4[${MOST_BALLS}]`, uMag: "vec4[2]",
    uRing: "vec4", uTake: "vec3", uFire: "vec2", uSky: "vec2", uGlow: "vec4",
  },
  letters: "mine", heal: 2.4, rim: 0, alone: [0.7, 9, 22], follow: true, play,
};
