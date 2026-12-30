/** Where the guitar hangs: over the end of the title, left of Max's shotgun; without room there, in the open sky to his right. Pure. */
import { clamp, type Rect } from "../kit";

export interface SeatIn {
  width: number;
  height: number;
  ink: Rect;
  phone: boolean;
  size: number;
  /** The muzzle of Max's shotgun and his right shoulder on the page; null without the still. */
  gun: { x: number; y: number } | null;
  shoulder: number;
}
export interface GuitarSeat {
  /** Px of one unit of the guitar. */
  unit: number;
  cx: number;
  cy: number;
}
/** Half its length and half its height, in units, as it hangs. */
export const HALF = { x: 1.24, y: 0.74 } as const;

export function seatGuitar({ width, height, ink, phone, size, gun, shoulder }: SeatIn): GuitarSeat | null {
  if (phone) {
    const unit = 43 * size;
    return { unit, cx: 22 + HALF.x * unit, cy: 58 };
  }
  let unit = clamp(height * 0.2, 80, 124) * size;
  const past = ink.left + ink.width;
  const leftOfGun = gun ? gun.x - 16 : width * 0.56 + HALF.x * unit;
  if (leftOfGun - 2 * HALF.x * unit > 16) {
    const cx = Math.min(leftOfGun - HALF.x * unit, Math.max(past + 1.45 * unit, leftOfGun - 2.4 * unit));
    let cy = height * 0.215;
    // Over the title it has to stay above the letters; too low a hero makes it smaller.
    if (cx - HALF.x * unit < past) {
      const room = ink.top - 12;
      if (2 * HALF.y * unit > room) unit = Math.max(64 * size, room / (2 * HALF.y));
      cy = Math.min(cy, ink.top - 8 - HALF.y * unit);
    }
    return { unit, cx, cy: Math.max(cy, HALF.y * unit) };
  }
  const cx = Math.max(shoulder + HALF.x * unit + 18, width * 0.5);
  if (cx + HALF.x * unit * 0.9 > width) return null;
  return { unit, cx, cy: height * 0.2 };
}
