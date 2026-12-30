/** Plants the hill once: every blade, stem and flower is one row of twelve numbers, far ones first. Pure. */
import { clamp, createRng, lerp } from "../kit";
import { type DoorScene, lineAt, litAt, nearness, onSlab } from "./layout";

/** root x, root y, length, width · lean, curl, turn, spring · tone, light, kind, sort. Angles in radians from upright, + = right. */
export const PLANT_ROW = [4, 4, 4] as const;
const N = 12;
export const KIND = { blade: 0, stem: 1, head: 2, ear: 3 } as const;
/** The whole part of a head's sort: what flower it is; +8 = down in the grass until the hill blooms (its stem too). */
export const FLOWER = { daisy: 0, buttercup: 1, campion: 2, clock: 3, late: 8 } as const;
/** Ribbon steps from root to tip. */
export const STEPS = 7;

export interface Meadow {
  /** Grows behind the door's stones, in front of them, and before the title's feet. */
  back: Float32Array;
  front: Float32Array;
  feet: Float32Array;
  /** Where dandelion clocks stand: x, y of the ball. */
  clocks: readonly (readonly [number, number])[];
}

/** Stops after every row of grass, so that whoever plants can let the page breathe. */
export function* planting(s: DoorScene, seed = 11): Generator<undefined, Meadow> {
  const rnd = createRng(seed);
  const { x: dx, y: dy, r } = s;
  const bell = () => (rnd() + rnd() + rnd()) * (2 / 3) - 1;
  const clocks: [number, number][] = [];
  const bottom = Math.min(s.height, s.foot[1]) + 0.3 * r;
  const top = Math.min(...s.crest.map((p) => p[1]));
  const wide = Math.max(...s.side.map((p) => p[1]));
  // Sorted while they are planted: one drawer for every half px of depth.
  const drawers = () => Array.from({ length: Math.ceil((bottom - top) * 2) + 4 }, (): number[][] => []);
  const back = drawers();
  const front = drawers();

  /** Slow hills and hollows of a value, -1..1. */
  const drift = (x: number, y: number, k: number) => Math.sin(x * 0.017 * k + 1.3 * Math.sin(y * 0.021 * k + k)) * Math.sin(y * 0.031 * k + 1.7 * Math.sin(x * 0.011 * k + 2 * k));
  // Tens of thousands of blades ask for the crest: read it once per px.
  const EDGE = 60;
  const table = Float32Array.from({ length: Math.ceil(wide) + 2 * EDGE }, (_, i) => lineAt(s.crest, i - EDGE));
  const crest = (x: number) => table[clamp(Math.round(x) + EDGE, 0, table.length - 1)];
  const slope = (x: number) => clamp((crest(x + 4) - crest(x - 4)) / 8, -1.6, 1.6);

  const grows = (x: number, y: number) => {
    if (y < crest(x) || y > bottom || x < -30 || x > wide) return false;
    const [qx, qy] = [(x - dx) / r, (y - dy) / r];
    const d = Math.sqrt(qx * qx + qy * qy);
    if (d < 1.17 || (Math.abs(qx) < 0.8 && qy > 0 && qy < 1.2)) return false;
    if (onSlab(s, x, y) < 0.92) return false;
    // It thins out where the still's own grass and path go on.
    return rnd() < clamp((lineAt(s.side, y) - x) / (0.34 * r) + 0.35, 0, 1);
  };
  /** The hill's own shape in the light: the sun stands behind it on the right. */
  const form = (x: number, y: number) => {
    const deep = (y - crest(x)) / r;
    const flank = slope(x);
    const near = clamp((Math.sqrt((x - dx) ** 2 + (y - dy) ** 2) / r - 1.12) / 0.5, 0, 1);
    return (1 + (flank < 0 ? 0.42 : 0.12) * clamp(flank * 1.2, -1, 1) * clamp(1.5 - deep, 0, 1) + 0.38 * Math.exp(-deep / 0.13) - 0.16 * clamp(deep, 0, 1)) * (0.5 + 0.5 * near);
  };
  const put = (row: number[]) => {
    const [x, y] = row;
    row[9] *= form(x, y);
    (y < dy - 0.35 * r || Math.abs(x - dx) > 1.9 * r ? back : front)[Math.max(0, Math.floor((y - top) * 2))].push(row);
  };
  const blade = (x: number, y: number, len: number, width: number, lean: number, curl: number, tone: number, kind: number = KIND.blade) => {
    if (!grows(x, y)) return;
    // Nothing grows up over the door's face, nor over the way in.
    const qx = Math.abs(x - dx) / r;
    if (y > dy && qx < 1.12) len = Math.min(len, Math.max(0.05 * r, y - dy - Math.sqrt(Math.max(0, 1.12 - qx * qx)) * 0.86 * r));
    // The way stays open: what grows before a flat stone stays short.
    for (const [cx, cy, w, h] of s.slabs) if (y > cy && Math.abs(x - cx) < w * 1.04) len = Math.min(len, Math.max(0.055 * r, y - cy - 0.45 * h));
    put([x, y, len, width, lean + slope(x) * 0.16, curl, rnd() * 6.28, 0.7 + 0.6 * rnd(), tone, litAt(s, x, y - len * 0.6), kind, rnd()]);
  };

  // The short grass under everything.
  for (let y = top; y < bottom; ) {
    const near = nearness(s, y);
    const step = 0.052 * r * near;
    for (let x = -20; x < wide; x += step) {
      const [px, py] = [x + (rnd() - 0.5) * step * 1.6, y + (rnd() - 0.5) * step];
      const d = drift(px, py, 1);
      blade(px, py, r * near * (0.17 + 0.05 * d) * (0.65 + 0.7 * rnd()), r * near * 0.0165 * (0.7 + 0.7 * rnd()), 0.42 * bell(), 0.9 * bell(), clamp(0.32 + 0.24 * d + 0.3 * bell(), 0, 1));
    }
    y += step * 0.62;
    yield;
  }
  // Tufts: long blades from one foot, falling to all sides.
  for (let y = top; y < bottom; ) {
    const near = nearness(s, y);
    const step = 0.25 * r * near;
    for (let x = -20; x < wide; x += step) {
      const [cx, cy] = [x + (rnd() - 0.5) * step * 1.3, y + (rnd() - 0.5) * step * 0.6];
      const big = 0.62 + 0.9 * rnd() ** 2.2 + 0.2 * drift(cx, cy, 1.6);
      const tone = clamp(0.46 + 0.62 * bell() + 0.22 * drift(cx, cy, 0.7), 0, 1);
      const wind = 0.16 + 0.12 * drift(cx, cy, 0.5);
      const count = Math.round((s.phone ? 15 : 23) * big);
      for (let i = 0; i < count; i++) {
        const t = bell();
        const len = r * near * big * (0.4 - 0.14 * t * t) * (0.6 + 0.55 * rnd());
        blade(cx + t * 0.1 * r * near, cy + bell() * 0.035 * r * near, len, r * near * 0.0185 * (0.65 + 0.7 * rnd()), t * 0.62 + wind + 0.12 * bell(), t * 0.95 + 0.35 * bell() + 0.25, clamp(tone + 0.16 * bell(), 0, 1));
      }
      if (rnd() < 0.17) blade(cx, cy, r * near * (0.46 + 0.16 * rnd()), r * near * 0.03, 0.14 + 0.16 * bell(), 0.3 + 0.3 * bell(), tone, KIND.ear);
    }
    y += step * 0.5;
    yield;
  }
  // Wild flowers stand in drifts, never behind text.
  const heads = s.phone ? 520 : 1300;
  for (let i = 0, tries = 0; i < heads && tries < 9000; tries++) {
    if (tries % 200 === 199) yield;
    const y = lerp(top, bottom - 0.25 * r, rnd() ** 0.8);
    const x = lerp(0, wide, rnd());
    const patch = drift(x, y, 1.25);
    // Those that wait for the bloom are everywhere; the others stand together.
    const late = rnd() < 0.72;
    if (rnd() > (late ? 0.55 + 0.45 * patch : clamp(0.12 + patch * 1.5, 0.05, 1)) || !grows(x, y)) continue;
    if (s.slabs.some(([cx, cy, w]) => y > cy && y < cy + 0.5 * r && Math.abs(x - cx) < w * 1.04)) continue;
    const near = nearness(s, y);
    const lit = litAt(s, x, y - 0.42 * r * near);
    const d = Math.hypot(x - dx, y - dy) / r;
    // No flower among the letters.
    const ink = s.phone ? null : s.ink;
    const head = y - 0.42 * r * near;
    if (ink && x > ink.left - 0.1 * r && x < ink.left + ink.width + 0.1 * r && head > ink.top - 0.12 * r && head < ink.top + ink.height + 0.1 * r) continue;
    if (lit < (late ? 0.4 : 0.5) || (d < 1.75 && y > dy && Math.abs(x - dx) < 1.05 * r)) continue;
    i++;
    const pick = rnd();
    const which = pick < 0.46 ? FLOWER.daisy : pick < 0.74 ? FLOWER.buttercup : pick < 0.982 ? FLOWER.campion : FLOWER.clock;
    const len = r * near * (0.4 + 0.16 * rnd());
    const size = r * near * [0.04, 0.028, 0.032, 0.05][which] * (0.8 + 0.4 * rnd()) * (late ? 1.2 : 1);
    const [lean, curl, turn, spring] = [0.1 + 0.24 * bell(), 0.2 + 0.4 * bell(), rnd() * 6.28, 0.6 + 0.4 * rnd()];
    put([x, y, len, r * near * 0.014, lean, curl, turn, spring, 0.5, lit, KIND.stem, (late ? FLOWER.late : 0) + rnd()]);
    put([x, y + 0.4, len, size, lean, curl, turn, spring, rnd(), lit, KIND.head, which + (late ? FLOWER.late : 0) + rnd() * 0.98]);
    if (which === FLOWER.clock) clocks.push([x + Math.sin(lean + curl / 2) * len, y - Math.cos(lean + curl / 2) * len]);
  }
  // Over the ring's upper edge the turf hangs down.
  const eave: number[][] = [];
  for (let i = 0; i < 620; i++) {
    const a = bell() * 1.35;
    const at = 1.19 + 0.09 * rnd();
    const [x, y] = [dx + Math.sin(a) * at * r, dy - Math.cos(a) * at * r];
    const side = rnd() < 0.5 + 0.35 * Math.sin(a) ? 1 : -1;
    const over = rnd() < 0.55;
    const lean = over ? side * (0.9 + 0.8 * rnd()) : a * 0.7 + 0.5 * bell();
    eave.push([x, y, r * (over ? 0.17 + 0.13 * rnd() : 0.2 + 0.1 * rnd()), r * 0.0155 * (0.7 + 0.6 * rnd()), lean, over ? side * (0.9 + 0.7 * rnd()) : 0.8 * bell(), rnd() * 6.28, 0.5 + 0.4 * rnd(), clamp(0.45 + 0.3 * bell(), 0, 1), litAt(s, x, y) * (over ? 0.8 : 1), KIND.blade, rnd()]);
  }
  eave.sort((a, b) => a[1] - b[1]);
  yield;
  const far = pack(back.flat());
  yield;
  return { back: far, front: pack([...eave, ...front.flat()]), feet: pack(feet(s, rnd)), clocks };
}
/** All at once. */
export function plant(s: DoorScene): Meadow {
  const work = planting(s);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

/** A few blades before the letters' feet: tall only at the title's two ends, or the line under it could not be read. */
function feet(s: DoorScene, rnd: () => number): number[][] {
  const ink = s.ink;
  if (!ink || s.phone || lineAt(s.crest, ink.left + ink.width / 2) < ink.top + ink.height * 0.8) return [];
  const out: number[][] = [];
  const count = Math.round(ink.width * 0.62);
  for (let i = 0; i < count; i++) {
    const u = rnd() * 1.06 - 0.03;
    const end = Math.max(1 - Math.abs(u - 0.045) / 0.075, 1 - Math.abs(u - 0.93) / 0.085, 0);
    const y = ink.top + ink.height + ink.height * (0.03 + 0.07 * rnd());
    const x = ink.left + ink.width * u;
    const len = ink.height * (0.1 + 0.05 * rnd() + end * (0.05 + 0.17 * rnd()));
    const t = rnd() + rnd() - 1;
    out.push([x, y, len, ink.height * 0.013 * (0.7 + 0.6 * rnd()), t * 0.55 + 0.1, t * 0.8 + 0.2, rnd() * 6.28, 0.7 + 0.5 * rnd(), rnd() * 0.7, 0.2 + litAt({ ...s, rows: [] }, x, y) * 0.62, KIND.blade, rnd()]);
  }
  return out.sort((a, b) => a[1] - b[1]);
}

function pack(rows: readonly number[][]): Float32Array {
  const out = new Float32Array(rows.length * N);
  rows.forEach((row, i) => out.set(row, i * N));
  return out;
}
