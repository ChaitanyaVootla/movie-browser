/**
 * Where everything is, in the layer's css pixels. Pure. Numbers in shares of the still were measured on it: a new image
 * needs new ones.
 */
import { clamp, type Rect } from "../kit";
import { EYE, FOOT, HEIGHT, seen } from "./shape";

/** The still these numbers belong to. */
export const PICTURE_NAME = "Ap6u3M5W0Lg2yiMrmdOZpnIW1Zk";

/** The faces in shares of the still: three men, the child. */
export const FACES = [
  { x: 0.529, y: 0.31, rx: 0.062, ry: 0.15 },
  { x: 0.695, y: 0.45, rx: 0.062, ry: 0.15 },
  { x: 0.867, y: 0.345, rx: 0.058, ry: 0.15 },
  { x: 0.644, y: 0.79, rx: 0.062, ry: 0.115 },
] as const;
/** Left edge of the sleeve in front, high above the foot of the glass and at its foot. */
const SLEEVE = { shoulder: 0.32, elbow: 0.236 } as const;

export interface Hero {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  rows: readonly Rect[];
  /** The still's own box, before we move it. */
  photo: Rect;
}

export interface Scene {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  rows: readonly Rect[];
  /** The still where it is now. */
  photo: Rect;
  shift: number;
  scale: number;
  /** Px per unit: the outer radius of the rim. */
  u: number;
  /** The middle of the foot of the glass at rest. */
  foot: { x: number; y: number };
  /** The tablets lie on this side of it, as far as this from its middle. */
  side: -1 | 1;
  room: number;
  /** How far it may be carried to each side, in units. */
  reach: [number, number];
  /** Where the counter's light ends, in units from the glass: black, full, full, black. */
  edge: [number, number, number, number];
  /** Where the counter ends towards the visitor. */
  front: number;
  /** How wide the still's soft left edge is. */
  soft: number;
  /** The canvas. */
  box: Rect;
  /** Whether chips lie on the counter. */
  chips: boolean;
}

/** What lies below the counter's line in front of the foot, in units. */
const LIP = -seen(0, 0, FOOT)[1];
/** How thick the counter's front edge is. */
export const EDGE = 0.17;

export function sceneOf(h: Hero): Scene | null {
  const { width: W, height: H, phone, ink, rows, photo } = h;
  if (ink.width < 80 || photo.width < 100) return null;
  const right = ink.left + ink.width;
  const tall = !phone && photo.left < -40;
  const last = FACES[2].x + FACES[2].rx;
  const from = right + 20;
  let scale = 1;
  let bare = false;
  if (tall) {
    // The page shows the middle of the still behind the title: smaller, all of them stand above it.
    scale = clamp(Math.min((W + 10) / photo.width, (ink.top + 6) / (0.9 * photo.height)), 0.4, 1);
  } else if (!phone) {
    // A little smaller if that makes room for the glass between the title and the first sleeve.
    const fit = (W - 13 - from - 2.02 * 0.18 * H) / (last - SLEEVE.elbow) / photo.width;
    scale = clamp(fit, 0.8, 1);
    bare = fit < 0.66;
  }
  const w = photo.width * scale;
  const left = phone ? photo.left : W - w;
  const room = phone ? 0 : Math.max(0, W - 5 - (left + last * w));
  const shift = Math.round(left - photo.left + room);
  const now: Rect = { left: photo.left + shift, top: photo.top, width: w, height: photo.height * scale };
  const sleeve = (share: number) => now.left + share * now.width;
  const front = phone || tall ? 1.12 : 9;

  let u: number;
  let foot: { x: number; y: number };
  if (phone || tall) {
    // On a ledge of the counter right above the letters, in the empty light on the left.
    const low = -seen(0, -EDGE, front)[1];
    const y = ink.top - (phone ? 3 : 10);
    const start = Math.max(8, now.left * 0.45);
    u = Math.min((sleeve(SLEEVE.elbow) - start) / 2.1, (y - (phone ? 22 : 70)) / (HEIGHT + low + 0.3));
    foot = { x: Math.max(start + u * 1.04, Math.min(ink.left + u, sleeve(0.12))), y: y - low * u };
  } else {
    const space = sleeve(SLEEVE.elbow) - 8 - from;
    if (bare) {
      // Under the title, beside the rows.
      const side = Math.max(0, ...rows.filter((r) => r.top > ink.top + ink.height - 4).map((r) => r.left + r.width));
      const top = ink.top + ink.height + 6;
      u = clamp((H - 12 - top) / (HEIGHT + LIP + 0.25), 30, 80);
      foot = { x: Math.max(side + 26 + u, Math.min(right - 0.2 * u, sleeve(SLEEVE.elbow) - u * 0.6)), y: H - 10 - LIP * u };
    } else {
      u = Math.min((0.72 * H) / HEIGHT, space / 2.02);
      foot = { x: clamp(now.left + 0.125 * now.width, from + u, from + Math.max(space - u, u)), y: H - 12 - LIP * u };
    }
  }
  if (u < 22) return null;
  const side = phone || tall ? 1 : -1;
  const face = now.left + (FACES[0].x - FACES[0].rx) * now.width;
  const far = clamp((face - 6 - u - foot.x) / u, 0.6, 1.7);
  const reach: [number, number] = [phone || tall ? Math.min(0, -(foot.x - u - 4) / u) : Math.max(-1.6, (right - 150 - (foot.x - u)) / u), far];
  const text = Math.max(0, ...rows.filter((r) => r.top + r.height > foot.y - 70).map((r) => r.left + r.width));
  const free = phone || tall ? -foot.x / u : (text + 26 - foot.x) / u;
  const spread = clamp(side < 0 ? -free : (W - 8 - foot.x) / u, 2.3, phone ? 3 : 3.9);
  const edge: Scene["edge"] = side < 0 ? [Math.max(free, -5.2), Math.max(free + 1.3, -3.4), 2.6, 4.4] : [-6, -5, 2.7, 4.2];
  const box = {
    left: 0,
    top: 0,
    width: Math.min(W, Math.ceil(Math.max(right + 40, foot.x + (Math.max(edge[3], 3) + 0.2) * u))),
    height: Math.min(H, Math.ceil(phone || tall ? ink.top + ink.height + 14 : H)),
  };
  return { width: W, height: H, phone, ink, rows, photo: now, shift, scale, u, foot, side, room: spread, reach, edge, front, soft: bare ? Math.max(110, right + 60 - now.left) : 110, box, chips: !phone && !tall };
}

/** The glass as a box on the layer. */
export function glassBox(l: Pick<Scene, "u" | "foot">, x = 0, lift = 0): Rect {
  const top = l.foot.y - seen(0, HEIGHT + lift, -1)[1] * l.u;
  return { left: l.foot.x + (x - 1) * l.u, top, width: 2 * l.u, height: l.foot.y - lift * l.u + LIP * l.u - top };
}

/** The strip of the canvas that the counter needs. */
export function counterBox(l: Scene, back: number): Rect {
  const top = Math.floor(l.foot.y - (seen(0, 0, -back)[1] + 0.55) * l.u);
  const bottom = Math.min(l.box.height, Math.ceil(l.foot.y + 0.9 * l.u + (l.phone ? 0 : 40)));
  const left = Math.max(0, Math.floor(l.foot.x + l.edge[0] * l.u));
  return { left, top, width: Math.ceil(Math.min(l.box.width, l.foot.x + l.edge[3] * l.u)) - left, height: Math.max(4, bottom - top) };
}

export const eyeSlope = EYE.y / EYE.z;
