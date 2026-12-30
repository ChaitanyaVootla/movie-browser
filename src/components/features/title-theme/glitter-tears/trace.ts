/** Where glitter would lie on lettering, and which way a tear would run down it. Pure; works on the logo's own pixels. */
import { clamp } from "../kit";

/** The letters as an alpha picture, `scale` picture pixels to one css pixel. */
export interface Letters {
  alpha: ArrayLike<number>;
  w: number;
  h: number;
  scale: number;
}
/** A tear's way: css px from the letters' top left corner, one point about every pixel of its length. */
export interface Track {
  points: { x: number; y: number }[];
  /** Index from which it hangs free under the letter. */
  free: number;
  /** Half width, px. */
  half: number;
}
const INK = 110;

/** The stretch of ink in row y nearest to x, not farther than `reach`; null = none. */
function runAt({ alpha, w, h }: Letters, x: number, y: number, reach: number): [number, number] | null {
  if (y < 0 || y >= h) return null;
  const ink = (i: number) => i >= 0 && i < w && alpha[y * w + i] > INK;
  let at = -1;
  for (let d = 0; d <= reach && at < 0; d++) at = ink(x - d) ? x - d : ink(x + d) ? x + d : -1;
  if (at < 0) return null;
  let a = at, b = at;
  while (ink(a - 1)) a--;
  while (ink(b + 1)) b++;
  return [a, b];
}

/** Lets a drop go at (x, y): it keeps to the stroke while there is one under it, then hangs `hang` px free. */
export function runDown(l: Letters, x0: number, y0: number, hang: number, rng: () => number, half = 2): Track {
  const points: Track["points"] = [];
  const s = l.scale, keep = half * s * 0.8;
  let x = x0, y = y0;
  for (; y < l.h; y++) {
    const run = runAt(l, Math.round(x), Math.round(y), Math.ceil(1.6 * s));
    if (!run) break;
    const [a, b] = run, wide = b - a;
    // Down the middle of an upright; along the near edge of a bowl.
    const to = wide < 14 * s ? (a + b) / 2 : clamp(x, a + keep, b - keep);
    x += clamp(to - x, -1.5, 1.5);
    if (Math.round(y - y0) % Math.max(1, Math.round(s)) === 0) points.push({ x: x / s, y: y / s });
  }
  const free = points.length, phase = rng() * 6.28;
  const end = points[free - 1] ?? { x: x0 / s, y: y0 / s };
  for (let i = 1; i <= hang; i++) points.push({ x: end.x + Math.sin(i * 0.11 + phase) * 0.5 - Math.sin(phase) * 0.5, y: end.y + i });
  return { points, free, half };
}

/** Per css column: the letters' top edge and how flat it is there (1 = level, 0 = too steep to hold anything). */
export function shelves(tops: ArrayLike<number>, scale: number, width: number): { y: number; flat: number }[] {
  const at = (x: number) => tops[clamp(Math.round(x * scale), 0, tops.length - 1)] / scale;
  return Array.from({ length: Math.floor(width) }, (_, x) => {
    const y = at(x), a = at(x - 2), b = at(x + 2);
    if (!Number.isFinite(y)) return { y: Infinity, flat: 0 };
    const slope = Math.max(Number.isFinite(a) ? Math.abs(y - a) : 0, Number.isFinite(b) ? Math.abs(b - y) : 0) / 2;
    return { y, flat: clamp(1.25 - slope * 0.8, 0, 1) };
  });
}

/** Chooses the tears: spread over the word, the long ones where a stroke carries them to the foot of a letter. */
export function chooseTracks(l: Letters, tops: ArrayLike<number>, o: { count: number; apart: number; size: number; floor: number }, rng: () => number): Track[] {
  const width = l.w / l.scale, all: { track: Track; x: number; worth: number }[] = [];
  for (let x = 2; x < width - 2; x += 1.5) {
    const top = tops[Math.round(x * l.scale)];
    if (!Number.isFinite(top)) continue;
    const half = o.size * (1.1 + rng() ** 2 * 1.7);
    const probe = runDown(l, x * l.scale, top + 1, 0, rng, half);
    const long = probe.free;
    if (long < 5) continue;
    // Down to the foot of a letter: hang well below it. A short one drips into the letter's eye.
    const foot = probe.points[long - 1].y, room = o.floor - foot;
    const hang = long > 30 * o.size ? (0.18 + 0.82 * rng() ** 1.3) * Math.min(room, 48 * o.size) : Math.min(room, (7 + rng() * 19) * o.size);
    if (hang < 5) continue;
    all.push({ track: { ...runDown(l, x * l.scale, top + 1, Math.round(hang), rng, half) }, x, worth: Math.min(long, 90 * o.size) / (90 * o.size) + rng() * 0.75 });
  }
  all.sort((a, b) => b.worth - a.worth);
  const out: { track: Track; x: number }[] = [];
  for (const c of all) {
    if (out.length >= o.count) break;
    const foot = c.track.points[c.track.points.length - 1];
    if (out.every((q) => Math.abs(q.x - c.x) > o.apart && Math.abs(q.track.points[q.track.points.length - 1].x - foot.x) > o.apart * 0.7)) out.push(c);
  }
  return out.sort((a, b) => a.x - b.x).map((c) => c.track);
}
