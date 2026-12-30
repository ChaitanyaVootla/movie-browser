/**
 * Where everything is, in the layer's css pixels. Pure. Numbers in shares of the still were measured on it: a new
 * image needs new ones.
 */
import { clamp, type Rect } from "../kit";

/** The still these numbers belong to. */
export const PICTURE_NAME = "jrHhN09pFlmQ7ayWUofJwumjt5P";

interface Round {
  x: number;
  y: number;
  rx: number;
  ry: number;
}
/** The two faces, in shares of the still: the man in front, the man behind him. */
const FACES: readonly Round[] = [
  { x: 0.534, y: 0.62, rx: 0.075, ry: 0.185 },
  { x: 0.597, y: 0.165, rx: 0.07, ry: 0.205 },
];

export interface Hero {
  width: number;
  height: number;
  phone: boolean;
  /** The ink of the title. */
  ink: Rect;
  /** The lines of text and the buttons under it. */
  rows: readonly Rect[];
  /** The still's own box, before we move it. */
  photo: Rect;
}

export type Line = readonly (readonly [x: number, y: number])[];
export interface Region {
  /** Its upper edge from left to right; nothing lies left or right of it. */
  top: Line;
  /** Where it ends below. */
  bottom: Line;
}

export interface Scene {
  width: number;
  height: number;
  phone: boolean;
  /** 1 on a hero 540 px high. */
  s: number;
  ink: Rect;
  rows: readonly Rect[];
  faces: readonly Round[];
  /** The heap, front and sides. */
  heap: readonly Region[];
  /** The thin drift along the feet of the letters. */
  drift: Region;
  /** The highest point of the heap and the lowest that is drawn. */
  crown: { x: number; y: number };
  floor: number;
  /** Where the text reaches as far as his face nothing can fall past it: its lower edge, else 0. */
  roof: number;
  /** Where the wind gathers them all. */
  column: { x: number; foot: number; top: number; r: number };
  /** What the still is moved and scaled by, so that both faces are clear of the title. */
  shift: number;
  scale: number;
}

/** Height of a line at `x`; Infinity beside it. */
export function lineAt(line: Line, x: number): number {
  if (!line.length || x < line[0][0] || x > line[line.length - 1][0]) return Infinity;
  for (let i = 1; i < line.length; i++) {
    const [x1, y1] = line[i];
    if (x > x1) continue;
    const [x0, y0] = line[i - 1];
    const t = (x - x0) / (x1 - x0 || 1);
    return y0 + (y1 - y0) * t * t * (3 - 2 * t);
  }
  return Infinity;
}

/** What leaves need between a line of text and a face, at scale 1. */
const GAP = 135;

/**
 * Above 768 px the still hangs on the right edge whatever its focal point, and on narrow screens the title would lie on
 * a face. So it moves to the right until the title and the lines beside his face are clear of it; where the man behind
 * would leave the screen first, it also shrinks a little, until the chin is above the first line of text.
 */
export function asideOf(h: Pick<Hero, "width" | "height" | "phone" | "ink" | "photo" | "rows">): { shift: number; scale: number } {
  if (h.phone) return { shift: 0, scale: 1 };
  const [front, back] = FACES;
  const { photo, ink } = h;
  const place = (scale: number) => {
    const [top, bottom] = [front.y - front.ry, front.y + front.ry].map((v) => photo.top + v * photo.height * scale);
    const text = [ink, ...h.rows].filter((r) => r.top < bottom && r.top + r.height > top).map((r) => r.left + r.width);
    const end = Math.max(0, ...text) - (photo.left + (front.x - front.rx) * photo.width * scale);
    const room = Math.max(0, h.width - (photo.left + (back.x + back.rx) * photo.width * scale) - 4);
    // With room to spare, wide enough for the leaves to fall through between the text and him.
    return { shift: Math.round(clamp(end + (GAP * h.height) / 540, 0, room)), scale, fits: end + 0.025 * h.width <= room };
  };
  const whole = place(1);
  if (whole.fits) return whole;
  const line = Math.min(...h.rows.filter((r) => r.top > ink.top + ink.height - 4).map((r) => r.top));
  return place(clamp((line - 4 - photo.top) / ((front.y + front.ry) * photo.height), 0.8, 1));
}

export function sceneOf(h: Hero): Scene | null {
  const { width: W, height: H, phone, ink, rows } = h;
  if (ink.width < 80 || h.photo.width < 100) return null;
  const s = phone ? 0.5 : clamp(Math.min(H / 540, W / 900), 0.8, 1.25);
  const { shift, scale } = asideOf(h);
  const photo = { left: h.photo.left + shift, top: h.photo.top, width: h.photo.width * scale, height: h.photo.height * scale };
  const faces = FACES.map((f) => ({ x: photo.left + f.x * photo.width, y: photo.top + f.y * photo.height, rx: f.rx * photo.width, ry: f.ry * photo.height }));
  const [L, R, B] = [ink.left, ink.left + ink.width, ink.top + ink.height];
  const tag = Math.min(H, ...rows.filter((r) => r.top > B - 4).map((r) => r.top));
  const drift: Region = { top: [[L - 6, B - 1], [L + 0.15 * ink.width, B - 5 * s], [R - 0.2 * ink.width, B - 5 * s], [R + 14 * s, B - 12 * s]], bottom: [[L - 6, tag - 7 * s], [R + 14 * s, tag - 7 * s]] };
  const face = faces[0];
  const chin = face.y + face.ry;
  if (phone) {
    const end = face.x - face.rx - 14;
    const heap: Region[] = [
      { top: [[-16, 0.36 * photo.height], [0.3 * end, 0.42 * photo.height], [0.68 * end, 0.6 * photo.height], [end, ink.top - 12]], bottom: [[-16, B + 4], [L - 14, B + 2], [L - 6, ink.top - 9], [end, ink.top - 8]] },
      { top: [[R + 8, B - 2], [R + 28, B - 24], [W + 14, B - 44]], bottom: [[R + 8, B + 6], [W + 14, B + 6]] },
    ];
    return { width: W, height: H, phone, s, ink, rows, faces, heap, drift, crown: { x: 0.25 * end, y: 0.42 * photo.height }, floor: B + 8, roof: 0, column: { x: 0.47 * end, foot: ink.top - 14, top: 14, r: 0.3 * end }, shift, scale };
  }
  const faceLeft = face.x - face.rx;
  const gap = faceLeft - R;
  // The two lowest rows, ratings and buttons, say how far to the left the heap may run out.
  const beside = Math.max(0, ...[...rows].sort((a, b) => b.top - a.top).slice(0, 2).map((r) => r.left + r.width));
  const under: Line = [[face.x - 0.2 * face.rx, chin + 0.055 * H], [face.x + 1.4 * face.rx, chin + 0.09 * H], [face.x + 2.9 * face.rx, H + 6]];
  const wide = gap > 130 * s;
  // Without room beside the title it lies between the buttons and the man in front.
  const side = Math.max(60 * s, faceLeft - beside);
  const textEnd = (x: number) => Math.max(0, ...rows.filter((r) => r.left + r.width > x - 40 * s).map((r) => r.top + r.height));
  const mid = beside + 0.6 * side;
  const crown = wide ? { x: R + 0.42 * gap, y: B - 0.115 * H } : { x: mid, y: Math.max(textEnd(mid) + 34 * s, 0.7 * H) };
  const right: Line = wide
    ? [[R - 14 * s, B - 10 * s], [R + 0.14 * gap, B - 0.03 * H], [crown.x, crown.y], [R + 0.7 * gap, B - 0.01 * H], [faceLeft - 6 * s, Math.max(B + 0.16 * H, chin - 0.06 * H)], ...under]
    : [[beside + 26 * s, H + 6], [beside + 0.3 * side, H - 0.42 * (H - crown.y)], [crown.x, crown.y], [faceLeft, Math.max(crown.y + 0.03 * H, chin - 0.02 * H)], ...under];
  const heap: Region[] = [{ top: right, bottom: [[right[0][0], H + 30 * s], [right[right.length - 1][0], H + 30 * s]] }];
  if (wide) heap.push({ top: [[beside + 34 * s, H + 6], [beside + 110 * s, H - 0.1 * H], [R + 0.1 * gap, H - 0.27 * H], [R + 0.3 * gap, tag]], bottom: [[beside + 34 * s, H + 30 * s], [R + 0.3 * gap, H + 30 * s]] });
  const shut = rows.filter((r) => r.top < chin + 30 * s && r.left + r.width > faceLeft - 0.75 * GAP * s && r.top > B - 4);
  const roof = Math.max(0, ...shut.map((r) => r.top + r.height));
  const back = faces[1];
  // The column: beside the title; else in the open picture above it; else behind the two men.
  const column = wide
    ? { x: R + 0.5 * gap, foot: H - 0.1 * H, top: 0.09 * H, r: Math.min(0.3 * gap, 150 * s) }
    : ink.top > 0.38 * H
      ? { x: Math.min(0.32 * W, back.x - back.rx - 130 * s), foot: ink.top - 20 * s, top: 0.05 * H, r: 95 * s }
      : { x: (back.x + back.rx + W) / 2, foot: H - 0.08 * H, top: 0.12 * H, r: Math.min(80 * s, 0.4 * (W - back.x - back.rx)) };
  return {
    width: W, height: H, phone, s, ink, rows, faces, heap, drift, crown, floor: H, roof,
    column,
    shift,
    scale,
  };
}

/** Whether a leaf of half-size `r` may rest or fly at this place: off the text and off the faces. */
export function free(l: Pick<Scene, "rows" | "faces">, x: number, y: number, r: number): boolean {
  for (const b of l.rows) if (x > b.left - r && x < b.left + b.width + r && y > b.top - r && y < b.top + b.height + r) return false;
  for (const f of l.faces) if (((x - f.x) / (f.rx + r)) ** 2 + ((y - f.y) / (f.ry + r)) ** 2 < 1) return false;
  return true;
}
