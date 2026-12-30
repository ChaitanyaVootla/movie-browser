/**
 * Where the crowd stands on this page: behind the title and, where there is room, past its end and down in front of her,
 * round a clearing in which the words lie. Pure; css px of the layer, y down.
 */
import { circleHitsRect, clamp, createRng, lerp, smoothstep, type Circle, type Rect } from "../kit";
import { aimCamera, distanceAt, project, type Camera } from "./camera";

/** The still, and what the field must know of it (shares of the picture). */
export const PICTURE_NAME = "eHaazLxM5LRMh0ySkVy7SK6wUWt";
export const PICTURE = { width: 3840, height: 2160 };
/** Her face down to the chin and the hand on the string. */
export const FACE = { x: 0.545, y: 0.245, r: 0.2 };
/** Where the embers begin, where she does, and the ember the first spark comes from. */
const EMBERS = 0.27;
const HER = 0.385;
export const EMBER = { x: 0.355, y: 0.62 };
/** The most matches there are. */
export const MOST = 960;

export interface FieldScene {
  width: number;
  height: number;
  phone: boolean;
  /** The still lies beside the title, not under it. */
  beside: boolean;
  cam: Camera;
  /** The title, and where its letters stand. */
  ink: Rect;
  feet: number;
  /** Px per match length at the title. */
  s: number;
  rows: readonly Rect[];
  photo: Rect;
  face: Circle;
  /** The still's fire: it lights the field from here. */
  fire: { x: number; y: number; reach: number };
  ember: { x: number; y: number };
  crowd: number;
}
export interface Measured {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect | null;
  rows: readonly Rect[];
  photo: Rect;
}

const right = (r: Rect) => r.left + r.width;
const bottom = (r: Rect) => r.top + r.height;

export function sceneOf(m: Measured, size: number, crowd: number): FieldScene | null {
  const { width, height, phone, photo } = m;
  if (width < 280 || height < 200) return null;
  const ink = m.ink ?? { left: phone ? width * 0.17 : 48, top: height * 0.48, width: phone ? width * 0.66 : 497, height: phone ? 32 : 62 };
  const feet = bottom(ink);
  const beside = !phone && photo.left > width * 0.1;
  const s = (phone ? 60 : clamp(height / 5.1, 88, beside ? 118 : 96)) * size;
  const pitch = phone ? 0.42 : 0.47;
  const cam = aimCamera(phone ? 520 : 820, pitch, width * (beside ? 0.42 : 0.5), feet - (phone ? 20 : 50), feet, s);
  const at = (u: number, v: number) => ({ x: photo.left + u * photo.width, y: photo.top + v * photo.height });
  return {
    width, height, phone, beside, cam, ink, feet, s, photo, crowd,
    rows: m.rows,
    face: { ...at(FACE.x, FACE.y), r: FACE.r * photo.height * 1.05 },
    fire: { ...at(beside ? 0.34 : 0.75, 0.6), reach: beside ? 330 : width * 0.55 },
    ember: at(EMBER.x, EMBER.y),
  };
}

/** The farthest row at `x`: high up over the title, low before her, but only once the crowd has thinned out by itself. */
function backRow(l: FieldScene, x: number): number {
  const at = (x - l.photo.left) / l.photo.width;
  if (l.phone) return l.feet - lerp(92, 62, smoothstep(0.3, 0.5, at));
  if (!l.beside) return l.feet - l.s * lerp(1.05, 0.8, smoothstep(0.35, 0.6, at));
  const far = Math.max(l.feet - l.s * 1.8, 74 + l.s * 0.72);
  return lerp(far, Math.max(l.feet + 30, l.height * 1.02), smoothstep(EMBERS + 0.02, HER + 0.015, at));
}

export interface Stick {
  x: number;
  y: number;
  s: number;
  up: number;
  /** Its own length (1 = usual), thickness, slant (rad) and how the square stick is turned (rad). */
  tall: number;
  thick: number;
  slant: number;
  turn: number;
  seed: number;
  /** Place on the ground. */
  gx: number;
  gz: number;
  /** How much of the still's fire reaches it, and what is left of that at the edge of the crowd, 0..1. */
  lit: number;
  /** How far down light gets between its neighbours in front, 0..1. */
  open: number;
}

/** How thickly they stand here, 1 = in the crowd. It thins out towards her in tongues and bays, with a few left on their own. */
export function thickness(l: FieldScene, x: number, y: number, gz: number): number {
  if (!l.beside) return 1;
  const at = (x - l.photo.left) / l.photo.width;
  const bay = Math.sin(gz * 1.9 + 0.7) * 0.03 + Math.sin(gz * 4.3 + x * 0.004) * 0.022 + Math.sin(gz * 0.8 + 2) * 0.02;
  // In front of her, along the bottom, a loose row of them goes on.
  const low = smoothstep(l.height * 0.82, l.height * 0.95, y);
  return Math.max(1 - 0.93 * smoothstep(EMBERS - 0.13, HER - 0.075, at + bay), 0.55 * low);
}

/** Px from the clearing in which the words lie; below 0 = in it. */
export function fromWords(l: FieldScene, x: number, y: number, up: number): number {
  if (l.phone || y <= l.feet - 3) return 1e3;
  const edge = Math.max(right(l.ink), ...l.rows.map(right)) + 14;
  return Math.max(x - edge + Math.max(0, y - l.feet - l.s) * 0.22, y - up - l.height);
}

/** Whether a match of this size may stand with its foot here. */
export function mayStand(l: FieldScene, x: number, y: number, s: number, up: number, wobble: number): boolean {
  const half = s * 0.09;
  if (x < -half * 2 || x > l.width + half * 2 || y - up > l.height - 6) return false;
  if (l.phone && y > l.feet + 12) return false;
  if (y < backRow(l, x) + wobble * l.s * 0.32) return false;
  // In front of her only the heads look in from below.
  if (l.beside && x > l.photo.left + l.photo.width * (HER + 0.02) && y - up < l.height * 0.85) return false;
  const box: Rect = { left: x - half, top: y - up * 1.12, width: half * 2, height: up * 1.12 };
  // Where the still lies behind the crowd, no flame may reach her face either.
  const flame = l.beside ? 0 : s * 0.55;
  if (circleHitsRect(l.face, { ...box, top: box.top - flame, height: box.height + flame })) return false;
  const hits = (r: Rect, mx: number, my: number) => box.left < right(r) + mx && x + half > r.left - mx && box.top < bottom(r) + my && y > r.top - my;
  if (y > l.feet - 3) {
    if (hits(l.ink, 12, 6)) return false;
    // The clearing with the words: open to the left, its edge uneven.
    if (fromWords(l, x - half, y, up) < 0) return false;
  }
  return !l.rows.some((r) => hits(r, 18, 8));
}

/** The crowd, farthest first: slightly uneven rows with a few gaps. */
export function plant(l: FieldScene, seed: number): Stick[] {
  const rng = createRng(seed);
  const wide = 0.3 / l.crowd;
  const deep = 0.285 / l.crowd;
  const near = distanceAt(l.cam, l.height + l.s * 1.5);
  const far = distanceAt(l.cam, Math.max(40, l.feet - l.s * 2.4));
  const out: Stick[] = [];
  for (let k = Math.floor(far / deep); k * deep > near; k--) {
    const z0 = k * deep;
    const row = project(l.cam, 0, z0);
    const reach = Math.ceil(l.width / row.s / wide / 2) + 3;
    const shift = (k % 2) * 0.5 + (rng() - 0.5) * 0.4;
    const mid = Math.round((l.width / 2 - l.cam.cx) / row.s / wide);
    for (let i = mid - reach; i <= mid + reach; i++) {
      const [a, b, c, d, e, f, g, w, h] = [rng(), rng(), rng(), rng(), rng(), rng(), rng(), rng(), rng()];
      const gx = (i + shift + (a - 0.5) * 0.62) * wide;
      const gz = z0 + (b - 0.5) * 0.62 * deep + Math.sin(gx * 1.7 + k * 0.4) * 0.05;
      const p = project(l.cam, gx, gz);
      // Gaps: single ones, and thin places where the fire hesitates.
      const thin = Math.sin(gx * 2.3 + 1.7 * Math.sin(gz * 1.9 + seed)) * Math.sin(gz * 2.9 + gx * 0.6);
      // The border of the words' clearing: ever fewer, shorter and darker ones, no two at the same distance.
      const border = smoothstep(-6, 96, fromWords(l, p.x, p.y, p.up));
      if (c < 0.05 || thin > 0.9 || h > (0.16 + 0.84 * border) * thickness(l, p.x, p.y, gz)) continue;
      const short = lerp(0.62 + 0.24 * e, 1, Math.min(1, border * 1.25));
      if (!mayStand(l, p.x, p.y, p.s, p.up * short, w * 2 - 1)) continue;
      const far01 = Math.hypot(p.x - l.fire.x, (p.y - p.up - l.fire.y) * 1.2) / l.fire.reach;
      out.push({
        ...p, gx, gz, seed: d,
        tall: (0.92 + e * 0.15) * short,
        thick: 0.92 + f * 0.17,
        slant: (g - 0.5) * 0.15 + ((p.x - l.cam.cx) / l.width) * 0.09,
        turn: 0.2 + c * 1.15,
        lit: (0.12 + 0.88 / (1 + far01 * far01 * 1.05)) * (0.3 + 0.7 * border),
        open: 0,
      });
    }
  }
  const kept = out.length > MOST ? out.slice(out.length - MOST) : out;
  // Matches standing right in front keep the light from the lower half.
  for (const p of kept) {
    let before = 0;
    for (const q of kept) if (q.gz < p.gz && p.gz - q.gz < 0.85 && Math.abs(q.gx - p.gx) < 0.4) before++;
    p.open = Math.max(0, 1 - before / 4);
  }
  return kept;
}

/** What the field covers on the page, for a first look at where it is. */
export function fieldBox(l: FieldScene): Rect {
  const top = Math.max(0, backRow(l, l.ink.left) - l.s * 0.85);
  const end = l.beside ? l.photo.left + l.photo.width * HER : l.width;
  return { left: 0, top, width: Math.min(l.width, end), height: l.feet - 4 - top };
}
