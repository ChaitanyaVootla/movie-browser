/** Feathers painted once, barb by barb: old bone white, only the last bit of a tip singed. Root at the top, growing down. */
import type { Kind } from "./wing";

type Rgb = [number, number, number];
const BONE: Rgb = [243, 237, 226];
const SHADE: Rgb = [186, 176, 166];
const SCORCH: Rgb = [122, 78, 50];
const CHAR: Rgb = [26, 17, 15];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => {
  const k = Math.min(1, Math.max(0, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export interface Sprite {
  canvas: HTMLCanvasElement;
  /** CSS px. */
  width: number;
  height: number;
  length: number;
  /** Where its root is in the picture. */
  rootX: number;
  rootY: number;
}
interface Shape {
  /** Widest, as a share of the length; the leading vane's part of that; where it is widest. */
  wide: number;
  lead: number;
  full: number;
  /** Below 1 = a rounder tip. */
  round: number;
  /** How far the tip hangs back, share of the length. */
  bend: number;
  /** How flat the barbs lie along the quill, and how much of the length has a quill at all. */
  rise: number;
  core: number;
  singe: number;
  shaft: number;
  shadow: number;
  /** How deep in the dark its root is, under the row above. */
  under: number;
}
const SHAPE: Record<Kind, Shape> = {
  primary: { wide: 0.108, lead: 0.3, full: 0.52, round: 0.72, bend: 0.17, rise: 1, core: 1, singe: 0.03, shaft: 0.085, shadow: 0.95, under: 0.85 },
  secondary: { wide: 0.165, lead: 0.4, full: 0.64, round: 0.56, bend: 0.045, rise: 0.95, core: 0.99, singe: 0.022, shaft: 0.065, shadow: 0.95, under: 0.85 },
  covert: { wide: 0.23, lead: 0.46, full: 0.56, round: 0.6, bend: 0.03, rise: 1.3, core: 0.88, singe: 0, shaft: 0.04, shadow: 0.7, under: 0.6 },
  small: { wide: 0.34, lead: 0.5, full: 0.3, round: 1.3, bend: 0.1, rise: 2.6, core: 0.6, singe: 0, shaft: 0, shadow: 0.1, under: 0.1 },
};
/** Paint sizes: length in wing units each kind is painted at (drawn scaled to the feather's own length). */
export const PAINTED: Record<Kind, number> = { primary: 1.7, secondary: 1, covert: 0.42, small: 0.17 };

function paintFeather(kind: Kind, len: number, dpr: number, rng: () => number): Sprite {
  const s = SHAPE[kind];
  const w = len * s.wide;
  const pad = Math.max(4, w * 0.45);
  const bend = len * s.bend * (0.8 + rng() * 0.4);
  const canvas = document.createElement("canvas");
  const [width, height] = [w * 1.7 + bend + pad * 2, len * 1.02 + pad * 2];
  const [rootX, rootY] = [pad + w * 0.85, pad];
  canvas.width = Math.ceil(width * dpr);
  canvas.height = Math.ceil(height * dpr);
  const ctx = canvas.getContext("2d");
  const sprite = { canvas, width, height, length: len, rootX, rootY };
  if (!ctx) return sprite;
  ctx.setTransform(dpr, 0, 0, dpr, rootX * dpr, rootY * dpr);
  const spine = (t: number) => bend * t * t;
  const vane = (t: number) => smooth(-0.04, 0.26, t) ** 0.7 * (t < s.full ? 1 : Math.max(0, 1 - ((t - s.full) / (1 - s.full)) ** 2.1) ** s.round);
  // Where the vane has come apart: the barbs on both sides of a split lean away from it.
  const splits = Array.from({ length: kind === "small" ? 0 : kind === "covert" ? 2 : 6 }, () => ({ at: 0.28 + rng() * 0.66, side: rng() < 0.4 ? -1 : 1, wide: 0.1 + rng() * 0.32 }));
  const reachOf = (t: number, side: number) => w * (side < 0 ? s.lead : 1 - s.lead) * vane(t);
  const lean = (t: number, side: number) => splits.reduce((c, q) => (q.side === side ? c + Math.sign(t - q.at) * q.wide * Math.exp(-Math.abs(t - q.at) / 0.02) : c), 0);
  /** End of the barb that starts at t. */
  const end = (t: number, side: number, k: number): [number, number] => {
    const reach = reachOf(t, side) * k;
    return [spine(t) + side * reach - reach * 0.3 * s.bend, Math.min(len * (1.008 - 0.05 * (reach / w) ** 2), t * len * s.core + reach * (s.rise + lean(t, side)))];
  };
  // A soft body under the barbs, so that only the splits let light through.
  ctx.fillStyle = "rgba(150,140,131,0.9)";
  const body = 1 - s.singe * 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let t = 0; t <= body; t += 0.02) ctx.lineTo(spine(t), t * len * s.core);
    for (let t = body; t >= 0; t -= 0.01) ctx.lineTo(...end(t, side, kind === "small" ? 0.3 : 0.72));
    ctx.fill();
  }
  const wave = [rng() * 7, rng() * 7, rng() * 7];
  const step = Math.max(0.36, 0.66 / dpr);
  ctx.lineCap = "round";
  const line = (c: Rgb, tone: number, alpha: number, a: [number, number], b: [number, number]) => {
    ctx.strokeStyle = `rgba(${Math.min(255, c[0] * tone) | 0},${Math.min(255, c[1] * tone) | 0},${Math.min(255, c[2] * tone) | 0},${alpha})`;
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.stroke();
  };
  for (let y = 0; y < len; y += step) {
    const t = y / len;
    for (const side of [-1, 1]) {
      const reach = reachOf(t, side);
      if (reach < 0.3) continue;
      const stray = rng() < 0.05 ? 1.12 : 0.92 + rng() * 0.09;
      const a: [number, number] = [spine(t), y * s.core];
      const b = end(t, side, stray);
      const m: [number, number] = [a[0] + (b[0] - a[0]) * 0.55, a[1] + (b[1] - a[1]) * 0.46];
      // Barbs lie in locks, and each vane arches: shaded at the quill, brightest in its middle.
      const lock = 0.5 + 0.2 * Math.sin(t * 37 + wave[0] + side + 3 * Math.sin(t * 11 + wave[1])) + 0.3 * Math.sin(t * 163 + wave[1] + 2 * Math.sin(t * 29));
      const tone = (0.87 + 0.1 * lock + 0.07 * rng()) * (side > 0 ? 0.94 : 1.02);
      const singe = s.singe * (1 + 0.45 * Math.sin(t * 170 + side * 2 + wave[2]) + 0.4 * rng());
      const burnt = (yy: number) => (s.singe ? yy / len - (1 - singe) : -1);
      const char = (c: Rgb, yy: number) => mix(mix(c, SCORCH, smooth(-0.035, 0, burnt(yy)) * 0.6), CHAR, smooth(-0.008, 0.01, burnt(yy)));
      ctx.lineWidth = step * 1.3;
      line(char(mix(SHADE, BONE, 0.5 + 0.3 * lock), a[1]), tone, 0.85, a, m);
      line(char(mix(SHADE, BONE, side > 0 ? 0.72 + 0.28 * lock : 1), b[1]), tone, kind === "small" ? 0.36 : 0.82, m, b);
    }
  }
  if (!s.shaft) return sprite;
  // The trailing vane dips away beside the quill; the quill itself is a pale round shaft with a dark side.
  const quill = (dx: number, wide: number, color: string, to: number) => {
    ctx.strokeStyle = color;
    for (let i = 0; i < 24; i++) {
      const [a, b] = [i / 24, (i + 1) / 24];
      if (b > to) break;
      ctx.lineWidth = Math.max(0.3, wide * (1 - a * 0.82));
      ctx.beginPath();
      ctx.moveTo(spine(a) + dx * (1 - a * 0.6), a * len);
      ctx.lineTo(spine(b) + dx * (1 - b * 0.6), b * len);
      ctx.stroke();
    }
  };
  ctx.globalCompositeOperation = "source-atop";
  ctx.lineCap = "butt";
  quill(w * 0.12, w * 0.24, "rgba(92,78,74,0.2)", 0.96);
  quill(w * 0.07, w * 0.1, "rgba(70,56,52,0.32)", 0.96);
  ctx.globalCompositeOperation = "source-over";
  const thick = Math.max(0.9, w * s.shaft);
  quill(thick * 0.42, thick, "rgba(66,50,45,0.85)", 0.95);
  quill(0, thick * 0.8, "rgb(214,200,178)", 0.965);
  quill(-thick * 0.16, thick * 0.34, "rgb(255,250,238)", 0.95);
  return sprite;
}

export type Plumage = Record<Kind, Sprite[]>;
export interface Lit {
  /** Out of the light, in the club's light, and in the red light of the still. */
  dark: Plumage;
  bone: Plumage;
  red: Plumage;
}
/** A copy in another light; `shadow` = how dark a soft one it drops on the feathers below it. */
function tint(s: Sprite, dpr: number, color: string, lift: string | null, shadow: number, depth = 0): Sprite {
  const layer = () => {
    const canvas = document.createElement("canvas");
    canvas.width = s.canvas.width;
    canvas.height = s.canvas.height;
    return { canvas, ctx: canvas.getContext("2d") };
  };
  const { canvas, ctx } = layer();
  if (!ctx) return s;
  ctx.drawImage(s.canvas, 0, 0);
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (lift) {
    ctx.globalCompositeOperation = "color-dodge";
    ctx.fillStyle = lift;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(s.canvas, 0, 0);
  if (lift) {
    // Little light gets in under the row above.
    const g = ctx.createLinearGradient(0, s.rootY * dpr, 0, (s.rootY + s.length * 0.62) * dpr);
    g.addColorStop(0, `rgba(0,0,0,${depth})`);
    g.addColorStop(0.45, `rgba(0,0,0,${depth * 0.55})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (!shadow) return { ...s, canvas };
  const under = layer();
  if (!under.ctx) return { ...s, canvas };
  const reach = Math.min(s.rootY, 9) * dpr;
  under.ctx.shadowColor = `rgba(14,5,6,${shadow})`;
  under.ctx.shadowBlur = reach * 0.9;
  under.ctx.shadowOffsetX = reach * 0.1;
  under.ctx.shadowOffsetY = reach * 0.3;
  under.ctx.drawImage(canvas, 0, 0);
  return { ...s, canvas: under.canvas };
}
/**
 * The plumage in its three lights, one feather per job: painting it all at once would hold a
 * phone up for a noticeable moment. `lit` is complete when every job has run.
 */
export function plumageJobs(unit: number, dpr: number, rng: () => number): { lit: Lit; jobs: (() => void)[] } {
  const empty = (): Plumage => ({ primary: [], secondary: [], covert: [], small: [] });
  const lit: Lit = { dark: empty(), bone: empty(), red: empty() };
  const kinds: Kind[] = ["primary", "secondary", "covert", "small"];
  const jobs = kinds.flatMap((kind) =>
    Array.from({ length: 4 }, () => () => {
      const s = paintFeather(kind, PAINTED[kind] * unit, dpr, rng);
      lit.dark[kind].push(tint(s, dpr, kind === "small" ? "rgb(134,115,110)" : "rgb(98,78,76)", null, SHAPE[kind].shadow));
      lit.bone[kind].push(tint(s, dpr, "rgb(255,249,240)", "rgb(26,24,21)", 0, SHAPE[kind].under));
      lit.red[kind].push(tint(s, dpr, "rgb(226,34,24)", "rgb(30,2,1)", 0, SHAPE[kind].under));
    })
  );
  return { lit, jobs };
}

/** One loose curl of down. */
export function paintDown(ctx: CanvasRenderingContext2D, size: number, rng: () => number): void {
  ctx.lineCap = "round";
  for (let i = 0; i < 90; i++) {
    const t = rng();
    const x = size * (0.2 + 0.55 * t);
    const y = size * (0.72 - 0.42 * t + 0.2 * t * t);
    const a = -0.6 + (rng() < 0.5 ? -1 : 1) * (0.7 + rng() * 0.7);
    const l = size * (0.1 + 0.2 * rng()) * (1 - t * 0.45);
    ctx.strokeStyle = `rgba(206,190,170,${0.1 + rng() * 0.34})`;
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.4, x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(226,212,190,0.7)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(size * 0.14, size * 0.78);
  ctx.quadraticCurveTo(size * 0.45, size * 0.46, size * 0.76, size * 0.48);
  ctx.stroke();
}
