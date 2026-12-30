/** Pure: the reeds of our own at the edges, and how the wind goes through them. */
import { between, clamp, createRng, type Rng } from "../kit";
import type { Lumps, Stop, Tone } from "./batch";
import { ground, project, type Bog } from "./layout";

interface Reed {
  x: number;
  y: number;
  long: number;
  wide: number;
  lean: number;
  bend: number;
  /** How far it answers the wind, and when. */
  give: number;
  late: number;
  tone: Tone;
  tip: Tone;
  cattail: boolean;
}
export interface Reeds {
  back: Reed[];
  front: Reed[];
}

const mix = (a: Tone, b: Tone, k: number): Tone => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const DARK: Tone = [0.02, 0.028, 0.009];
const MOSS: Tone = [0.075, 0.1, 0.022];
const STRAW: Tone = [0.2, 0.165, 0.055];

function reed(rng: Rng, x: number, y: number, long: number, lean: number, light: number, cattail = false): Reed {
  const dry = rng() < 0.22;
  return {
    x, y, long, lean, cattail,
    wide: cattail ? 0.95 : between(rng, 1.2, 2.3) * (0.6 + long / 170),
    bend: cattail ? between(rng, -0.12, 0.12) : Math.sign(lean || 1) * between(rng, 0.25, 1.5),
    give: cattail ? 0.5 : between(rng, 0.7, 1.3),
    late: rng() * 0.8,
    tone: mix(DARK, MOSS, light * 0.45),
    tip: mix(DARK, dry ? STRAW : MOSS, light),
  };
}

export function reedsOf(b: Bog): Reeds {
  const rng = createRng(77);
  const { cam, shore, height, kind, him, rows } = b;
  const back: Reed[] = [];
  const front: Reed[] = [];
  const far = shore.slice(0, 13);
  const end = far[far.length - 1].x;
  const many = kind === "phone" ? 26 : 44;
  for (let i = 0; i < many; i++) {
    const x = -20 + ((i + rng()) / many) * (end + 10);
    if (x > him - 30) continue;
    // Low behind the letters, taller beside them.
    const beside = clamp(Math.max(b.logo.left - x, x - b.logo.left - b.logo.width) / 50, 0, 1);
    back.push(reed(rng, x, far[0].y + between(rng, -3, 5), between(rng, 18, 40) + beside * between(rng, 10, 52), between(rng, -0.45, 0.45), 0.2 + 0.4 * beside, rng() < 0.12 * beside));
  }
  const word = Math.max(...rows.map((r) => r.left + r.width), 0);
  // The right bank: along the foot of the still's own grass, over the seam.
  const bank = shore.slice(13, 25);
  for (let i = 0; i < (kind === "phone" ? 0 : 30); i++) {
    const at = rng() * (bank.length - 1.01);
    const [p, q] = [bank[Math.floor(at)], bank[Math.floor(at) + 1]];
    const f = at % 1;
    const [x, y] = [p.x + (q.x - p.x) * f + between(rng, -9, 12), p.y + (q.y - p.y) * f + between(rng, -4, 8)];
    if (x > him - 24 || y > height - 6 || (kind !== "wide" && x < word + 14 && y > b.foot + 20)) continue;
    const w = project(cam, 0, 0, ground(cam, x, y).z).w;
    const tail = rng() < 0.16;
    const long = (tail ? between(rng, 62, 92) : between(rng, 24, 78)) * w;
    front.push(reed(rng, x, y, Math.min(long, Math.max(20, him - x)), tail ? between(rng, -0.12, 0.12) : between(rng, -0.5, 0.35), between(rng, 0.55, 1), tail));
  }
  // The left edge, close to the viewer: only as wide as the margin beside the text.
  const margin = Math.max(10, Math.min(b.logo.left, ...rows.map((r) => r.left)) - 8);
  for (let i = 0; i < 11; i++) {
    const y = b.foot + 30 + ((i + rng()) / 11) * (height - b.foot - 24);
    front.push(reed(rng, between(rng, -12, margin * 0.35), y, between(rng, 46, 110), between(rng, -0.35, 0.1), between(rng, 0.35, 0.75), rng() < 0.18));
  }
  front.sort((p, q) => p.y - q.y);
  return { back, front };
}

/** The wind at a time: -1..1 with a gust on top. */
export const windAt = (now: number, gust: number, late: number): number =>
  gust * (0.55 + 0.45 * Math.sin((now - late) * 2.3)) * (0.8 + 0.2 * Math.sin((now - late) * 5.1));

export function drawReeds(out: Lumps, reeds: readonly Reed[], now: number, gust: number, tug: number): void {
  for (const r of reeds) {
    const N = r.long > 58 ? 9 : 6;
    const wind = (windAt(now, gust, r.late + r.x * 0.0016) * 0.42 + tug * 0.3) * r.give;
    const stops: Stop[] = [];
    let [x, y] = [r.x, r.y];
    const step = r.long / (N - 1);
    for (let i = 0; i < N; i++) {
      const s = i / (N - 1);
      const w = r.cattail ? r.wide * (1 - 0.45 * s) : r.wide * Math.min(1, 0.55 + s * 2.2) * (1 - s ** 2.2) + 0.15;
      stops.push({ x, y, w, tone: mix(r.tone, r.tip, s) });
      const a = r.lean + (r.bend + wind) * (r.cattail ? s : s * s * 1.2 + s * 0.2);
      x += Math.sin(a) * step;
      y -= Math.cos(a) * step;
    }
    out.ribbon(stops, 0.55);
    if (r.cattail) {
      const [p, q] = [stops[N - 4], stops[N - 2]];
      const [dx, dy] = [q.x - p.x, q.y - p.y];
      const l = Math.hypot(dx, dy) || 1;
      const half = 7.5;
      const brown: Tone = [0.17, 0.078, 0.026];
      const shape = [0.55, 0.95, 1, 1, 0.95, 0.55];
      out.ribbon(shape.map((w, i) => ({ x: q.x + (dx / l) * (i / 2.5 - 1) * half, y: q.y + (dy / l) * (i / 2.5 - 1) * half, w: w * 2.7, tone: brown })), 0.25);
    }
  }
}
