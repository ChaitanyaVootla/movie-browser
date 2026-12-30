/** Which corner of the title the cap hangs on, and how big it is. Pure. */
import type { LogoLedge, Rect } from "../kit";
import { ledgeLevel, rotation } from "../kit";

export interface Hang {
  yaw: number;
  pitch: number;
  roll: number;
}
/** How it hangs: turned, tipped towards us, and down on the peak's side. */
export const HANG: Hang = { yaw: -0.52, pitch: 0.42, roll: -0.36 };
/** Where there is no room to hang it: set down on the letters. */
export const LAID: Hang = { yaw: -0.52, pitch: 0.24, roll: 0.2 };
/** The picture hangs from the hero's right edge and is as big as the hero is high: the horse's ears begin this many hero heights from the right. The cap never lies on the horse. */
const HORSE = 1.565;
/** The place inside the back of the band where the letter holds it, in cap units (see cap.glsl.ts). */
export const HOOK = [-0.66, -0.04, 0.34] as const;
/** What the canvas shows, in cap units to each side. */
export const VIEW = 1.2;

export interface CapScene {
  hang: Hang;
  /** The letter's corner. */
  hook: { x: number; y: number };
  /** Pixels per cap unit; side of the square canvas. */
  unit: number;
  side: number;
  /** The cap at rest. */
  body: Rect;
  /** How far it may fly, px: across (minus = to the left) and up. */
  across: number;
  up: number;
  width: number;
  height: number;
  phone: boolean;
}

/** Pure: the last letter's top corner: the outermost column of the last 9% that is nearly as high as the highest there. */
export function lastCorner(tops: Float32Array | null, ink: Rect): { x: number; y: number } {
  const flat = { x: ink.left + ink.width * 0.985, y: ink.top + ink.height * 0.08 };
  if (!tops || tops.length < 12) return flat;
  const from = Math.floor(tops.length * 0.91);
  let best = Infinity;
  for (let i = from; i < tops.length; i++) best = Math.min(best, tops[i]);
  if (!Number.isFinite(best)) return flat;
  const k = ink.width / tops.length;
  for (let i = tops.length - 1; i >= from; i--) if (tops[i] <= best + ink.height * 0.12) return { x: ink.left + i * k, y: ink.top + tops[i] * k };
  return flat;
}

/** Pure: a point of the cap on the canvas, in units from its middle (y down). */
export function project(p: readonly number[], yaw: number, pitch: number, roll: number): { x: number; y: number } {
  const r = rotation(yaw, pitch, roll);
  const z = r[6] * p[0] + r[7] * p[1] + r[8] * p[2];
  const near = 5 / (5 - z);
  return { x: (r[0] * p[0] + r[1] * p[1] + r[2] * p[2]) * near, y: -(r[3] * p[0] + r[4] * p[1] + r[5] * p[2]) * near };
}

export function placeCap(l: LogoLedge, size: number): CapScene {
  const ink = l.ink ?? { left: l.width * 0.05, top: l.height * 0.4, width: l.width * 0.3, height: l.height * 0.2 };
  const corner = lastCorner(l.tops, ink);
  let unit = (l.phone ? 45 : Math.min(112, Math.max(78, l.height * 0.186))) * size;
  const free = l.width - HORSE * l.height;
  // The letter goes a little way up into it.
  let hang = HANG;
  let hook = { x: corner.x - unit * 0.05, y: corner.y + unit * 0.06 };
  const middle = () => {
    const at = project(HOOK, hang.yaw, hang.pitch, hang.roll);
    return { x: hook.x - at.x * unit, y: hook.y - at.y * unit };
  };
  let mid = middle();
  let body: Rect = { left: mid.x - 0.86 * unit, top: mid.y - 0.72 * unit, width: 1.76 * unit, height: 1.46 * unit };
  // On a tablet the horse is off the page: it hangs on the last letter, below his face.
  const off = free < ink.left + 1.86 * unit * 0.91;
  if (!l.phone && !off && body.left + body.width > free) {
    unit *= 0.91;
    hang = LAID;
    const [w, h] = [1.86 * unit, 1.2 * unit];
    const right = Math.min(free, ink.left + ink.width);
    const y = ledgeLevel(l.tops, ink, right - w * 0.85, right - w * 0.15) ?? ink.top + ink.height * 0.08;
    body = { left: right - w, top: y - h + unit * 0.19, width: w, height: h };
    const at = project(HOOK, hang.yaw, hang.pitch, hang.roll);
    // Its middle in the body, from the picture of the laid cap.
    mid = { x: body.left + 0.92 * unit, y: body.top + 0.64 * unit };
    hook = { x: mid.x + at.x * unit, y: mid.y + at.y * unit };
  }
  const room = free - (body.left + body.width);
  const left = -Math.min(l.phone ? l.width * 0.5 : 2.6 * unit, mid.x - 0.9 * unit);
  return {
    hang,
    hook,
    unit,
    side: Math.round(unit * VIEW * 2),
    body,
    // It flies over the dark, never at the horse.
    across: l.phone || room < unit * 1.2 ? left : Math.min(2.6 * unit, room),
    up: unit * 0.62,
    width: l.width,
    height: l.height,
    phone: l.phone,
  };
}
