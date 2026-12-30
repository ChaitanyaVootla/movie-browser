/** Where everything is: pure numbers from the measured hero. Layer px, y down (the floor is in world space, y up). */
import { clamp, type LogoLedge, type Rect } from "../kit";
import { letterFloor, type Floor } from "./ground";
import type { RoomPlace, Veil } from "./room";
import { TILT } from "./tilt";
import type { V3 } from "./vec";

export interface HeroScene {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  /** How far the letters go back, px on the screen. */
  deep: number;
  /** px per unit of the mouse, and of the lamp and its light. */
  u: number;
  unit: number;
  floor: Floor;
  /** The canvas. */
  home: Rect;
  room: RoomPlace;
  /** Where the lamp hangs from and its size. */
  lamp: { x: number; y: number; size: number };
  lens: V3;
}
/** The bulb under the point it hangs from, in the lamp's units (see LAMP). */
export const BULB_DROP = 36;

export function layOut(l: LogoLedge, picture: Rect | null, words: readonly Rect[], veil: Veil, size: number): HeroScene | null {
  const { ink, tops, width, height, phone } = l;
  if (!ink || !tops || ink.width < 180) return null;
  const unit = clamp(ink.width / 410, 0.7, 1.3) * size;
  // Nose to rump it is a quarter of the title: smaller, and nobody sees its feet.
  const u = unit * (phone ? 1.36 : 1.27);
  const deep = 6.6 * unit;
  const floor = letterFloor(ink, tops, u, deep / Math.sin(TILT));
  const rest = floor.left + (floor.right - floor.left) * (phone ? 0.24 : 0.3);
  const top = -floor.body(rest);
  // Clear of the page's bar at the top, of the mouse on its hind legs, and of the men in the picture.
  const lampSize = (phone ? 0.92 * unit : clamp((top - 64) / 160, 0.62, 1.28)) * size;
  const bulbY = Math.max((phone ? 14 : 66) + 24 * lampSize, top - 152 * unit);
  const lamp = { x: rest, y: bulbY - BULB_DROP * lampSize, size: lampSize };
  const [x0, x1] = [Math.max(0, Math.floor(ink.left - 40)), Math.min(width, Math.ceil(ink.left + ink.width + 70 * unit))];
  const text = words.length
    ? words.reduce((a, b) => {
        const [x, y] = [Math.min(a.left, b.left), Math.min(a.top, b.top)];
        return { left: x, top: y, width: Math.max(a.left + a.width, b.left + b.width) - x, height: Math.max(a.top + a.height, b.top + b.height) - y };
      })
    : { left: ink.left, top: ink.top + ink.height + 40, width: ink.width, height: 200 };
  return {
    width, height, phone, ink, deep, u, unit, floor, lamp,
    home: { left: x0, top: 0, width: x1 - x0, height: Math.min(height, Math.ceil(ink.top + ink.height + 16)) },
    room: { width, height, picture, veil, words: text, phone, scale: unit },
    lens: [width * 0.5, -height * 0.45, 1150],
  };
}
