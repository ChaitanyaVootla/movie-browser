/** The Grand Budapest Hotel: a pink cake stands in the painted valley like the hotel's twin, the title piped on it. */
import type { Point } from "../kit/geometry";
import { boxDistance, type Play, type Stage, type SurfaceScene, type SurfaceSpec } from "../kit/surface";
import { goesOn } from "../night-shutters/wide-land.glsl";
import { MATERIAL, ROSES } from "./material";

/** The bridge before the far mountains: no rock, no tower, no stag in it. */
const VALLEY = [0.17, 0.3] as const;

interface Cake {
  /** One piping unit in css px. */
  k: number;
  mid: number;
  top: number;
  /** Half the width of the upper tier, and how high it is (units). */
  half: number;
  tier: number;
}

export function cakeOf(s: SurfaceScene): Cake {
  const k = s.ink.width / 487;
  const mid = s.ink.left + s.ink.width / 2;
  const top = s.ink.top - 27 * k;
  const half = Math.max(s.ink.width / 2 + (s.width < 1200 ? 42 : 72) * k, s.phone ? s.width * 0.6 : 0);
  return { k, mid, top, half, tier: (s.ink.top + s.ink.height + 15 * k - top) / k };
}

/** The nearest place to x, y where `ok` holds: a rose goes beside the letters, not behind them. */
export function besides(x: number, y: number, reach: number, ok: (x: number, y: number) => boolean): Point {
  for (let r = 0; r <= reach; r += 8) {
    for (let i = 0; i < (r ? 16 : 1); i++) {
      const p = { x: x + Math.cos((i * Math.PI) / 8) * r, y: y + Math.sin((i * Math.PI) / 8) * r };
      if (ok(p.x, p.y)) return p;
    }
  }
  return { x, y };
}

/** How far each half slides, units. */
const APART = 50;
/** The knife goes between BUDA and PEST: there, in shares of the title's width. */
const SLICE = 0.542;

function play(stage: Stage): Play {
  const { scene: s, field, bits, time, rng, toLetters } = stage;
  const cake = cakeOf(s);
  const { k, mid, top, half, tier } = cake;
  const roses = Array.from({ length: ROSES }, () => ({ x: 0, y: 0, r: 1, g: 0, from: 0 }));
  const string = { half: 1, y: 0, sag: 0, g: 0, from: 0 };
  let next = 0;
  let open = 0;
  let pace = 0;
  let apart = 0;
  let seam = 0;
  let opened = 0;

  const bottom = top + tier * k;
  const cut = s.ink.left + SLICE * s.ink.width;
  const onCake = (x: number, y: number) => Math.abs(x - mid) < half + (y > bottom ? 36 * k : 0) && y > top - 6;
  const crumbs = (x: number, y: number, n: number, wide: number, speed: number) => {
    bits.throw({ kind: "crumb", n, x, y, wide, size: [0.8 * k, 2.6 * k], speed, angle: -Math.PI / 2, spread: 1.3, color: [0.93, 0.76, 0.5], life: 2.5 });
    bits.throw({ kind: "crumb", n: Math.ceil(n / 2), x, y, wide, size: [0.8 * k, 2.2 * k], speed, angle: -Math.PI / 2, spread: 1.3, color: [0.95, 0.68, 0.74], life: 2 });
  };
  const furrow = (ax: number, ay: number, bx: number, by: number, speed = 0) => field.stroke(ax, ay, bx, by, (15 - 3 * Math.min(1, speed / 2600)) * Math.max(k, 0.8), 11 * k);
  /** Room for a rose: on the cake, on one tier, clear of letters and texts. */
  const room = (r: number) => (x: number, y: number) =>
    x > Math.max(r, mid - half + r + 6) && x < mid + half - r - 6 && y > top + r + 14 * k && y < s.height - r - 24 && Math.abs(y - bottom) > r + 12 * k &&
    toLetters(x, y) > r * 0.72 && s.texts.every((t) => boxDistance(t, x, y) > r);
  const pipe = (x: number, y: number, r: number) => {
    const rose = roses[next++ % ROSES];
    Object.assign(rose, { x, y, r, g: 0, from: stage.now() });
    return rose;
  };
  /** A piped thing: there after `long` s, sinks into the icing at the end of its life. */
  const age = (from: number, long: number, life: number): number => {
    const t = stage.now() - from;
    if (t <= 0) return 0;
    return t < long ? t / long : t < life ? 1 : Math.min(2, 1 + (t - life) / 1.6);
  };

  return {
    stroke: ({ from, to, speed }) => {
      furrow(from.x, from.y, to.x, to.y, speed);
      if (onCake(to.x, to.y) && rng() < 0.16) crumbs(to.x, to.y, 2, 6, 150);
    },
    click: (go, x, y) => {
      if (go === 1) {
        const r = 27 * Math.max(k, 0.7);
        const p = besides(x, y, 420 * k, room(r));
        pipe(p.x, p.y, r);
      } else if (go === 2) {
        // As tidy as the film: what is done on one side is done on the other, and a string joins the two.
        const r = 21 * Math.max(k, 0.7);
        const ok = room(r);
        const p = besides(mid + Math.max(40 * k, Math.abs(x - mid)), y, 420 * k, (a, b) => a - mid > r + 8 && ok(a, b) && ok(Math.max(2 * mid - a, r + 1), b));
        const far = p.x - mid;
        const a = pipe(mid - far, p.y, r);
        pipe(mid + far, p.y, r);
        Object.assign(string, { half: far, y: a.y, sag: Math.min(46 * k, s.height - a.y - 30), from: stage.now() + 0.45 });
      } else {
        // BUDA and PEST: the cake is cut in two.
        apart = 1;
        seam = 1;
        for (const [at, n] of [[0.05, 14], [0.18, 12]] as const) time.after(at, () => crumbs(cut, top + tier * k * (0.2 + 0.5 * rng()), n, 70 * k, 190));
        const mine = (opened = stage.now());
        time.after(1.75, () => {
          if (opened === mine) apart = 0;
        });
        time.after(2.05, () => crumbs(cut, bottom - 30 * k, 7, 30 * k, 90));
      }
    },
    alone: (turn) => {
      if (turn % 2 === 0) return void pipe(mid + (rng() < 0.5 ? -1 : 1) * half * 0.8, top + tier * k * 0.42, 21 * k);
      // Nobody can leave it alone: a finger that is not there takes some.
      const [cx, cy, r] = [mid + half * 0.8, top + 84 * k, 26 * k];
      const at = (t: number) => {
        const a = -0.4 + t * 5.2;
        return { x: cx + Math.cos(a) * r * (0.95 - 0.5 * t), y: cy + 40 * k * t * t + Math.sin(a) * r * (1.25 - 0.7 * t) };
      };
      let last = at(0);
      time.over(0.95, (t) => {
        const p = at(t * t * (3 - 2 * t));
        field.stroke(last.x, last.y, p.x, p.y, 10.5 * k, 10 * k);
        last = p;
      });
      time.after(0.95, () => crumbs(last.x, last.y, 3, 4, 120));
    },
    step: (dt) => {
      let moving = false;
      if (apart > 0 || open > 0.001 || Math.abs(pace) > 0.01) {
        const pull = apart > 0 ? 70 : 90;
        pace += ((apart - open) * pull - pace * 12.5) * dt;
        open += pace * dt;
        if (open < 0) [open, pace] = [0, 0];
        moving = true;
      } else if (seam > 0) {
        seam = Math.max(0, seam - dt / 1.6);
        moving = true;
      }
      for (const r of roses) {
        const was = r.g;
        r.g = r.from ? age(r.from, 0.7, 11) : 0;
        if (r.g >= 2) r.from = r.g = 0;
        if (r.g !== was || r.from > stage.now()) moving = true;
      }
      if (string.from) {
        const was = string.g;
        string.g = age(string.from, 0.6, 10);
        if (string.g >= 2) string.from = string.g = 0;
        if (string.g !== was || string.from > stage.now()) moving = true;
      }
      return moving;
    },
    values: () => ({
      uK: k, uCake: [mid, top, half], uTier: [0, tier], uLoops: [78, (half / k - 82) / 4], uPink: [0.72, 0.235, 0.33],
      uGoes: goesOn(s.still, VALLEY, 0.45),
      uFade: [s.still.left + s.still.width * 0.24, s.still.left + s.still.width * 0.36],
      uOpen: open * APART * k, uSeam: seam, uSlice: cut, uRose: roses.flatMap((r) => [r.x, r.y, r.r, r.g]), uString: [string.half, string.y, string.sag, string.g],
    }),
  };
}

export const SUGAR_ICING: SurfaceSpec = {
  id: "sugar-icing", picture: "gcIRvOuqPhNPldvv7e19vlWyxZZ", people: [],
  material: MATERIAL,
  uniforms: {
    uK: "float", uCake: "vec3", uTier: "vec2", uLoops: "vec2", uPink: "vec3", uFade: "vec2", uGoes: "vec3", uOpen: "float", uSeam: "float", uSlice: "float",
    uRose: `vec4[${ROSES}]`, uString: "vec4",
  },
  letters: "mine", heal: 9, rim: 0.34, alone: [0.5, 17, 29],
  area: (s) => (s.phone ? { left: 0, top: s.still.top + s.still.height - 126, width: s.width, height: s.height } : { left: 0, top: 0, width: Math.max(s.still.left + s.still.width * 0.37, cakeOf(s).mid + cakeOf(s).half + 110), height: s.height }),
  play,
};
