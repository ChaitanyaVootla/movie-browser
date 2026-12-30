/** Where the lacquer lies on the yellow (pure): the picture, the edge, its drips, what has to stay black. */
import { clamp, createRng, smoothstep, type Point, type Rect } from "../kit";

/** The still, in its own pixels; its ground is one flat yellow, so it goes on for ever on every side. */
export const PICTURE = { name: "toBh6jTjwM2z9q44k0z5wBfIOr4", width: 3840, height: 2160 } as const;
/** Traced on the still (shares): how far left the woman and what she holds reach at this height. */
const HER: readonly (readonly [v: number, u: number])[] = [
  [0.03, 0.85], [0.1, 0.836], [0.2, 0.812], [0.3, 0.797], [0.45, 0.793], [0.53, 0.779], [0.6, 0.751], [0.7, 0.706], [0.77, 0.672], [0.79, 0.68], [0.8, 0.758], [0.98, 0.762],
];
const HER_FEET = 0.94;
const HER_HEAD = 0.045;
/** With a hand's width of yellow beyond her. */
const HER_RIGHT = 0.935;

export interface Box4 {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Drip {
  x: number;
  /** Where it leaves the edge, and the middle of its round end. */
  y0: number;
  tip: number;
  r: number;
  /** Width of its neck (share of r), extra width of its end (share of r). */
  neck: number;
  bulb: number;
  /** 0: part of the edge. More: a run that lies on the black, this high. */
  lift: number;
  lean: number;
}

/** The outline of the resting lacquer; the shader and `outline` below draw the same one. */
export interface Edge {
  /** Black on the left of this, and above `y1` (there) to `y2` (at `x2`). */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Black below this, all the way to the right. */
  strip: number;
  /** This much of the pool never leaves, not even with the sheet. */
  floor: number;
  /** One unit of thickness in px. */
  unit: number;
}

export interface LacquerScene {
  w: number;
  h: number;
  phone: boolean;
  view: Box4;
  /** The leftmost point of her and what she holds. */
  herLeft: number;
  ink: Rect | null;
  /** The texts and buttons under the title. */
  quiet: Rect | null;
  edge: Edge;
  drips: Drip[];
  /** The drip that gets heavy by itself. */
  heavy: number;
  /** The free black where a cut opens by itself. */
  free: readonly [Point, Point];
}

export interface Measured {
  w: number;
  h: number;
  phone: boolean;
  /** The page's own picture (its full extent, uncropped). */
  picture: Box4;
  ink: Rect | null;
  quiet: Rect | null;
}

const right = (r: Rect | null) => (r ? r.left + r.width : 0);
const bottom = (r: Rect | null) => (r ? r.top + r.height : 0);

/** She stands clear of the title at every width: beside it, or (phones) on the pool above it. */
function placePicture(m: Measured, floor: number): Box4 {
  const ratio = PICTURE.width / PICTURE.height;
  if (m.phone) {
    const h = (floor - 3 - 9) / (HER_FEET - HER_HEAD);
    return { x: m.w - h * ratio * 0.955, y: floor - 3 - h * HER_FEET, w: h * ratio, h };
  }
  const free = (b: Box4) => b.x + 0.672 * b.w;
  if (free(m.picture) > right(m.ink) + 120) return m.picture;
  const h = Math.min(m.h * 0.74, (m.w - right(m.ink) - 72) / (HER_RIGHT - 0.672) / ratio);
  return { x: m.w - h * ratio * HER_RIGHT, y: m.h * 0.935 - h * HER_FEET, w: h * ratio, h };
}

/** The leftmost x of the woman at this height; far right where she is not. */
export function herLeft(view: Box4, y: number): number {
  const v = (y - view.y) / view.h;
  if (v < 0.02 || v > 0.99) return Infinity;
  let i = 1;
  while (i < HER.length - 1 && HER[i][0] < v) i++;
  const [a, b] = [HER[i - 1], HER[i]];
  const k = clamp((v - a[0]) / (b[0] - a[0]), 0, 1);
  return view.x + (a[1] + (b[1] - a[1]) * k) * view.w;
}

/** Share between the body and the far end of the overhang, tip (share of the hero), radius (units). */
const DRIPS: readonly (readonly [f: number, tip: number, r: number, neck: number, bulb: number])[] = [
  [0.03, 0.62, 1.5, 0.8, 0.12], [0.2, 0.39, 0.66, 0.6, 0.42], [0.315, 0.84, 0.86, 0.5, 0.55], [0.43, 0.27, 0.56, 0.7, 0.3],
  [0.545, 0.5, 1.12, 0.56, 0.36], [0.67, 0.2, 0.6, 0.66, 0.34], [0.775, 0.325, 0.78, 0.55, 0.46], [0.9, 0.105, 0.56, 0.7, 0.3],
];
const TABLET_DRIPS: readonly (readonly [f: number, tip: number, r: number, neck: number, bulb: number])[] = [
  [0.11, 0.37, 0.72, 0.6, 0.42], [0.265, 0.57, 1.05, 0.55, 0.42], [0.47, 0.245, 0.62, 0.66, 0.34], [0.64, 0.17, 0.56, 0.7, 0.3], [0.815, 0.26, 0.95, 0.56, 0.36],
];
const PHONE_DRIPS: readonly (readonly [f: number, tip: number, r: number, neck: number, bulb: number])[] = [
  [0.17, 0.76, 1.15, 0.6, 0.35], [0.31, 0.5, 0.72, 0.6, 0.45], [0.435, 0.83, 0.92, 0.5, 0.5], [0.575, 0.42, 0.66, 0.66, 0.35], [0.73, 0.6, 1.08, 0.55, 0.42], [0.87, 0.27, 0.6, 0.7, 0.3],
];

export function composeLacquer(m: Measured): LacquerScene {
  const { w, h, phone, ink, quiet } = m;
  const unit = phone ? 8 : clamp(h / 45, 10.5, 14);
  // On a phone the title stands in the pool, on the page the pool is only a rim under her.
  const strip = phone ? (ink ? ink.top - 9 : h * 0.4) : h - Math.max(17, h * 0.038);
  const view = placePicture(m, strip);
  const tipX = view.x + 0.672 * view.w;
  // An upright tablet: she stands low, and it hangs down over her from above.
  const over = !phone && view !== m.picture;
  const x1 = phone ? -30 : Math.max(right(ink) + 34, Math.min(w * 0.625, tipX - 64));
  const head = view.x + 0.836 * view.w;
  const x2 = phone ? w * 0.68 : over ? w * 1.04 : Math.min(head - 46, x1 + Math.max(150, w * 0.185));
  const edge: Edge = { x1, y1: phone ? 56 : over ? h * 0.27 : h * 0.185, x2, y2: phone ? -16 : over ? h * 0.035 : -h * 0.06, strip, floor: phone ? h - 15 : strip, unit };
  const rng = createRng(24);
  const reach = phone ? strip : h;
  const drips: Drip[] = (phone ? PHONE_DRIPS : over ? TABLET_DRIPS : DRIPS).flatMap(([f, tip, r, neck, bulb], i) => {
    const x = x1 + (x2 - x1) * f;
    const y0 = hang(edge, x) - unit * 1.6;
    // Never closer to her than a hand's width.
    let end = reach * tip;
    while (end > y0 + unit && herLeft(view, end + unit * 2) < x + unit * 3.4) end -= 4;
    // Little room: a small one, and not beside another small one, or they melt into one lump.
    const small = clamp((end - y0) / (unit * 9), 0, 1);
    if (small < 0.55 && i % 2 && !over && !phone) return [];
    return [{ x, y0, tip: Math.max(end, y0 + unit * 2.6), r: r * unit * (0.5 + 0.5 * small), neck, bulb, lift: 0, lean: (rng() - 0.5) * unit * 0.7 }];
  });
  // Runs that have dried half into the black: long, low, only the light shows them.
  if (!phone) {
    const from = right(ink) + 60;
    for (const [f, tip, r, lift] of [[0.2, 0.55, 1.5, 0.16], [0.74, 0.8, 1.25, 0.14]] as const) {
      const x = from + (x1 - 26 - from) * f;
      if (x1 - from > 90) drips.push({ x, y0: -unit * 6, tip: h * tip, r: r * unit, neck: 0.8, bulb: 0.42, lift, lean: (rng() - 0.5) * unit * 1.6 });
    }
  }
  const above = (ink?.top ?? h * 0.4) - 64;
  const free: readonly [Point, Point] = phone
    ? [{ x: 8, y: 25 }, { x: w * 0.36, y: 13 }]
    : above > 44
      ? [{ x: w * 0.055, y: 64 + above * 0.66 }, { x: Math.min(x1 * 0.62, w * 0.055 + 480), y: 64 + above * 0.3 }]
      : [{ x: right(quiet) + 26, y: bottom(ink) + 26 }, { x: x1 - 24, y: h * 0.86 }];
  // The one with the most room gets heavy, the fatter the better.
  const pull = (d: Drip) => (d.lift > 0 || d.x < x1 + unit * 3 ? 0 : Math.min(roomBelow(edge, view, d), h * 0.24) * d.r ** 2);
  const heavy = drips.reduce((best, d, i) => (pull(d) > pull(drips[best]) ? i : best), 0);
  return { w, h, phone, view, herLeft: tipX, ink, quiet, edge, drips, heavy, free };
}

/** How far a drip could still come down before it is too near to her or to the pool. */
export function roomBelow(e: Edge, view: Box4, d: Drip): number {
  const end = rim(e, d.x) - e.unit * 3;
  let y = d.tip;
  while (y < end && herLeft(view, y + e.unit * 2) > d.x + e.unit * 3.4) y += 4;
  return y - d.tip;
}

/** The underside of the overhang at x. */
export function hang(e: Edge, x: number): number {
  const k = e.unit / 12;
  return e.y1 + (e.y2 - e.y1) * smoothstep(e.x1 - e.unit * 4, e.x2, x) + k * (7 * Math.sin((x / k) * 0.031 + 0.7) + 4 * Math.sin((x / k) * 0.067 + 2.1));
}

/** The pool's upper rim at x. */
export function rim(e: Edge, x: number): number {
  const k = e.unit / 12;
  return e.strip + k * (3.2 * Math.sin((x / k) * 0.019 + 0.4) + 1.9 * Math.sin((x / k) * 0.047 + 1.9));
}

const flank = (e: Edge, y: number) => {
  const k = e.unit / 12;
  return e.x1 + k * (9 * Math.sin((y / k) * 0.0205 + 1.2) + 4.5 * Math.sin((y / k) * 0.051 + 0.3));
};

export function dripAt(d: Drip, x: number, y: number): number {
  const yy = clamp(y, d.y0, d.tip);
  const s = (yy - d.y0) / Math.max(1, d.tip - d.y0);
  const r = d.r * (1.4 + (d.neck - 1.4) * smoothstep(0, 0.5, s) + (1 + d.bulb - d.neck) * Math.exp(-(((d.tip - yy) / (d.r * 1.7)) ** 2)));
  return Math.hypot(x - d.x - d.lean * Math.sin(s * 2.6), y - yy) - r;
}

/** Distance to the resting edge in px, about: negative on the black. Without the soft webs of the shader. */
export function outline(s: LacquerScene, drips: readonly Drip[], x: number, y: number): number {
  const e = s.edge;
  let d = Math.min(x - flank(e, y), y - hang(e, x), rim(e, x) - y);
  for (const k of drips) if (k.lift === 0) d = Math.min(d, dripAt(k, x, y));
  return d;
}

const outside = (r: Rect, x: number, y: number) => Math.hypot(Math.max(r.left - x, 0, x - r.left - r.width), Math.max(r.top - y, 0, y - r.top - r.height));

export const onText = (s: LacquerScene, x: number, y: number): boolean => s.quiet !== null && outside(s.quiet, x, y) < 10;

/** On her (with a little room): nothing is played, thrown or laid there. */
export const onHer = (s: LacquerScene, x: number, y: number, room = 14): boolean => x > herLeft(s.view, y) - room;

/** Small drops that have lain beside the edge since it was poured. */
export function satellites(s: LacquerScene): (Point & { r: number })[] {
  const rng = createRng(7);
  const { edge } = s;
  const out: (Point & { r: number })[] = [];
  for (let i = 0; i < 400 && out.length < (s.phone ? 5 : 9); i++) {
    const r = edge.unit * (0.13 + 0.28 * rng() ** 2.5);
    const x = Math.max(8, edge.x1) + rng() * (edge.x2 - edge.x1);
    const y = 12 + rng() * (edge.strip - 24);
    const far = outline(s, s.drips, x, y);
    if (far < edge.unit * 0.8 || far > edge.unit * 2.6 || onHer(s, x, y, 26)) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.y - y) < edge.unit * 2)) continue;
    out.push({ x, y, r });
  }
  return out;
}

export interface Keep {
  w: number;
  h: number;
  /** r: how close a letter is, g: the quiet texts. */
  data: Uint8Array;
}

/** What the lacquer never leaves, once, for the graphics card. */
export function bakeKeep(s: LacquerScene, w: number, h: number, near: (x: number, y: number) => number): Keep {
  const data = new Uint8Array(w * h * 4);
  for (let j = 0, i = 0; j < h; j++) {
    for (let k = 0; k < w; k++, i += 4) {
      const [x, y] = [((k + 0.5) / w) * s.w, ((j + 0.5) / h) * s.h];
      data[i] = near(x, y) * 255;
      data[i + 1] = s.quiet ? (1 - smoothstep(2, s.phone ? 16 : 26, outside(s.quiet, x, y))) * 255 : 0;
    }
  }
  return { w, h, data };
}
