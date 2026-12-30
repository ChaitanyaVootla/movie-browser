/** Where the cup stands, and where its base edge holds it when it tips. Pure. */
import { besideLogo, type LogoLedge, type Rect } from "../kit";
import { BASE, FLOOR, LIP, WIDE } from "./trophy.glsl";

/** Seen from a little above, turned a little to the right. */
export const VIEW = { yaw: 0.12, pitch: 0.2 } as const;
/** Half the canvas in cup units, and how far its middle lies below the cup's own. */
export const SPAN = 1.03;
export const DROP = 0.155;

/** The picture hangs from the hero's right edge and is as big as the hero is high: its first face begins this many hero heights from the right. */
const CAST = 0.98;

export interface CupScene {
  body: Rect;
  unit: number;
  /** The square canvas, standing cup. */
  side: number;
  left: number;
  top: number;
  /** The y of the floor under the middle of the base. */
  floor: number;
  phone: boolean;
  /** No room beside the title without standing on a face: it stands on the letters. */
  perched: boolean;
}

export function placeCup(l: LogoLedge, size: number): CupScene {
  const tall = LIP - FLOOR + 0.04;
  const aspect = (WIDE * 2) / tall;
  const free = l.phone ? l.width : l.width - CAST * l.height;
  const put = (share: number, width: number) => besideLogo({ ...l, width }, { aspect, share: share * size, phonePx: 84 * size, gap: 0.1 });
  let { rect } = put(0.365, l.width);
  const perched = !l.phone && rect.left + rect.width > free;
  // Smaller there: over the letters only the air above the title is free.
  if (perched) rect = put(0.25, free).rect;
  if (l.phone && l.ink) {
    // Faces fill the picture down to the title: on its letters the cup would stand on them. Beside the last letter, then.
    const from = l.ink.left + l.ink.width + 4;
    const room = Math.min(84 * size * aspect, l.width - 5 - from);
    if (room >= 55 * aspect) Object.assign(rect, { left: from, width: room, height: room / aspect, top: l.ink.top + l.ink.height - room / aspect });
  }
  const unit = rect.height / tall;
  // The front of the round base hangs below its middle: that front stands on the line.
  const floor = rect.top + rect.height - BASE * Math.sin(VIEW.pitch) * unit;
  const side = unit * 2 * SPAN;
  const cx = rect.left + rect.width / 2;
  return { body: rect, unit, side, left: cx - side / 2, top: floor + FLOOR * unit * Math.cos(VIEW.pitch) + DROP * unit - side / 2, floor, phone: l.phone, perched };
}

/** How far the cup's middle moves when it tips by `lean` (right = positive) over the edge of its base. Cup units, y down. */
export function tipped(lean: number): { x: number; y: number } {
  const px = lean >= 0 ? BASE : -BASE;
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  // P - R P for P = (px, FLOOR), R = clockwise by lean, y up.
  return { x: px - (px * c + FLOOR * s), y: -(FLOOR - (-px * s + FLOOR * c)) };
}
