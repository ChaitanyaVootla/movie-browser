/** Which tower lies under the pointer: its roof, or its front on the way down to the street. Pure. */
import type { Point } from "../kit";
import { towerAt, type Tower } from "./outline";
import type { Room } from "./layout";

export function towerUnder(room: Room, eye: { nadir: Point; eye: number }, towers: readonly Tower[], x: number, y: number, near = 26): number {
  const { ink, u } = room;
  const most = 1 + room.deep / eye.eye;
  // Down along the ray; the first letter it meets is the one that shows here.
  for (let k = 1; k < most; k += 0.012 * most) {
    const [px, py] = [eye.nadir.x + (x - eye.nadir.x) * k, eye.nadir.y + (y - eye.nadir.y) * k];
    const at = towerAt(towers, (px - ink.left) / ink.width, (py - ink.top) / ink.height);
    if (at >= 0) return at;
  }
  let [best, dist] = [-1, near * u];
  towers.forEach((t, i) => {
    const dx = Math.max(ink.left + t.x0 * ink.width - x, 0, x - ink.left - t.x1 * ink.width);
    const dy = Math.max(ink.top + t.y0 * ink.height - y, 0, y - ink.top - t.y1 * ink.height);
    const d = Math.hypot(dx, dy);
    if (d < dist) [best, dist] = [i, d];
  });
  return best;
}
