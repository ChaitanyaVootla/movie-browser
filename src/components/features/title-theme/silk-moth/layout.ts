/** Where everything is in the hero: the letters it sits on, the man's face it keeps off, the text it never covers. */
import {
  backdropPoint, clamp, createRng, heroControls, measureBackdrop, relRect, type LogoLedge, type Rect,
} from "../kit";
import { COCOON } from "./cocoon";
import type { World } from "./moth";
import type { SilkMothParams } from "./params";
import { EYE, eyeX } from "./routes";
import type { MothFrame } from "./stage";
import type { Spot } from "./swarm";
import type { V3 } from "./vec";

export interface MothScene {
  world: World;
  /** The part of the hero its canvas covers. */
  win: Rect;
  width: number;
  height: number;
  phone: boolean;
  eye: V3;
  beam: MothFrame["beam"];
  keep: number;
  cocoon: Rect & { side: 1 | -1 };
  swarm: Spot[];
}
export interface Oval {
  x: number;
  y: number;
  rx: number;
  ry: number;
}
/** The man in the still, as shares of the picture: head, mask and straps. */
const FACE = { x: 0.48, y: 0.43, rx: 0.215, ry: 0.48 };

/** Left and right edge of the oval at height y; null above and below it. */
export function ovalAt(o: Oval, y: number): [number, number] | null {
  const k = 1 - ((y - o.y) / o.ry) ** 2;
  return k <= 0 ? null : [o.x - o.rx * Math.sqrt(k), o.x + o.rx * Math.sqrt(k)];
}

/** Places on the letters where it can sit with its wings spread, the first one at `side`; a good step apart. Its body never hides a tall letter's stem. */
export function perchesOn(ink: Rect, size: number, width: number, face: Oval | null, side: 1 | -1, tops: Float32Array | null, step = 1.12): number[] {
  const y = ink.top - 0.35 * size;
  const at = face && ovalAt(face, y);
  const free = (x: number) => x - 0.92 * size > 2 && x + 0.92 * size < width - 2 && (!at || x + 0.95 * size < at[0] || x - 0.95 * size > at[1]);
  const low = tops ? [...tops].filter(Number.isFinite).sort((p, q) => p - q) : [];
  const usual = low[Math.floor(low.length * 0.5)] ?? 0;
  const hides = (x: number) => {
    if (!tops) return false;
    const c = ((x - ink.left) / ink.width) * tops.length;
    for (let i = Math.max(0, Math.round(c - 0.12 * size)); i <= Math.min(tops.length - 1, c + 0.12 * size); i++) if (tops[i] < usual - 0.05 * size) return true;
    return false;
  };
  const [a, b] = [ink.left + 0.1 * size, ink.left + ink.width - 0.25 * size];
  const all: number[] = [];
  // First where every letter stays whole; a far place is worth a covered stem when there is no other.
  for (const strict of [true, false]) for (let i = 0; i <= 160; i++) {
    const x = side > 0 ? b + (a - b) * (i / 160) : a + (b - a) * (i / 160);
    if (free(x) && !(strict && hides(x)) && all.every((p) => Math.abs(p - x) >= (strict ? step : 2.4) * size)) all.push(Math.round(x));
  }
  return all.length ? all : [Math.round(side > 0 ? Math.min(b, width - 0.95 * size) : Math.max(a, 0.95 * size))];
}

/** Places in the dark for the others: seen from `eye`, not on the man, the title or the text. */
export function darkSpots(width: number, roof: number, keep: number, size: number, face: Oval | null, busy: readonly Rect[], eye?: V3): Spot[] {
  const rng = createRng(1988);
  const out: Spot[] = [];
  for (let i = 0; i < 1400 && out.length < 60; i++) {
    const deep = rng();
    const s = size * (0.52 - 0.24 * deep);
    const [x, y] = [rng() * width, roof + rng() * (keep - roof)];
    const at = face && ovalAt({ ...face, rx: face.rx + 0.75 * s, ry: face.ry + 0.5 * s }, y);
    if (x < 0.5 * s || x > width - 0.5 * s || y < roof + 0.45 * s || y > keep - 0.7 * s) continue;
    if (at && x > at[0] && x < at[1]) continue;
    if (busy.some((r) => x > r.left - 0.8 * s && x < r.left + r.width + 0.8 * s && y > r.top - 0.55 * s && y < r.top + r.height + 0.5 * s)) continue;
    if (out.some((o) => Math.hypot(o.x - x, (o.y - y) * 1.25) < 0.8 * (o.size + s))) continue;
    out.push({ x: Math.round(x), y: Math.round(y), z: -20 - 90 * deep, size: Math.round(s * 10) / 10, turn: Math.round((rng() - 0.5) * 90) / 100 });
  }
  // They hang deeper than the letters: there, so that they are seen here.
  return eye ? out.map((o) => {
    const k = 1 - o.z / eye[2];
    return { ...o, x: eye[0] + (o.x - eye[0]) * k, y: -eye[1] + (o.y + eye[1]) * k };
  }) : out;
}

export function placeMoth(ledge: LogoLedge, section: HTMLElement, layer: HTMLElement, origin: DOMRect, params: SilkMothParams): MothScene | null {
  const { width, height, phone } = ledge;
  const ink = ledge.ink ?? { left: width * 0.05, top: height * 0.5, width: Math.min(420, width * 0.6), height: 48 };
  const roof = phone ? 4 : 66;
  // As large as the dark above the title allows.
  const size = Math.round(params.size * (phone ? clamp(width * 0.13, 44, 56) : clamp(Math.min(height * 0.18, width * 0.11, (ink.top - roof) / 0.98), 62, 128)));
  const picture = measureBackdrop(section, origin);
  let face: Oval | null = null;
  if (picture) {
    const [a, b] = [backdropPoint(picture, 0, 0), backdropPoint(picture, 1, 1)];
    face = { x: a.x + (b.x - a.x) * FACE.x, y: a.y + (b.y - a.y) * FACE.y, rx: (b.x - a.x) * FACE.rx, ry: (b.y - a.y) * FACE.ry };
  }
  const words: Rect[] = [];
  for (const el of Array.from(section.querySelectorAll("blockquote, [data-testid='ratings-bar']"))) {
    const r = relRect(el.getBoundingClientRect(), origin);
    if (r.width > 4 && r.height > 4) words.push(r);
  }
  words.push(...heroControls(section, layer, origin));
  const under = words.filter((r) => r.top > ink.top + ink.height * 0.6).map((r) => r.top);
  const keep = Math.round(Math.min(height, ink.top + ink.height + 0.9 * size, ...under) - 1);
  const right = ink.left + ink.width;
  // Beside the last letter, unless he is there.
  const him = face && ovalAt(face, ink.top + ink.height * 0.4);
  const on = (a: number, b: number) => (him ? Math.max(0, Math.min(b, him[1]) - Math.max(a, him[0])) : 0);
  const side: 1 | -1 = phone || on(right - 1.17 * size, right + 0.6 * size) <= on(ink.left - 0.6 * size, ink.left + 1.05 * size) ? 1 : -1;
  // Where he begins, to the right of the title's end; else nothing is there.
  const edge = him && !phone && (side < 0 || him[0] > right) ? him[0] : width;
  const perches = perchesOn(ink, size, phone ? width : Math.min(width, edge + 0.2 * size), face, side, ledge.tops);
  const w = Math.round(phone ? width : Math.min(width, Math.max(edge + 0.5 * size, right + 1.2 * size)));
  const hang = { x: side > 0 ? right + 0.08 * size : ink.left - 0.08 * size, y: Math.max(ink.top - 0.03 * size, Math.min(ink.top + 0.17 * ink.height, keep - 3 - (COCOON.height - COCOON.hang.y) * size)) };
  const cw = COCOON.width * size;
  const eye: V3 = [eyeX(ink), -(ink.top - 0.5 * size), EYE];
  return {
    world: {
      ink, size, phone, roof: roof + (phone ? 0.5 : 0.66) * size,
      left: 0.8 * size,
      right: phone ? width - 0.95 * size : side > 0 ? Math.max(right - 0.5 * size, Math.min(edge - 0.8 * size, right + 1.6 * size)) : edge - 0.8 * size,
      perches, home: 0, stir: params.stir, face,
    },
    win: { left: 0, top: 0, width: w, height: keep },
    width, height, phone, keep,
    eye,
    beam: { x: ink.left + ink.width * 0.72, y: ink.top - 0.75 * size, nx: 0.5, ny: 0.866, half: 1.25 * size },
    cocoon: { left: hang.x - (side > 0 ? COCOON.hang.x * size : cw - COCOON.hang.x * size), top: hang.y - COCOON.hang.y * size, width: cw, height: COCOON.height * size, side },
    swarm: darkSpots(phone ? w : Math.min(w, right + 0.5 * size), roof, keep, phone ? size * 0.92 : size * 0.78, face, [{ left: ink.left - 4, top: ink.top, width: ink.width + 0.7 * size, height: keep - ink.top }, ...words], eye),
  };
}
