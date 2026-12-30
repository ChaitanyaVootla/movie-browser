/** The one great frost of the third blow: where it takes root, and when it first reaches each cell of the cold. Pure. */
import { CELL } from "./cold";
import type { Root } from "./ferns";
import { clearance, type Room } from "./layout";
import { EDGE, type Outline } from "./letters";
import { RIDGE, type Ridges } from "./segments";

/** Path length (px) the picture of the ferns covers, against the longest way over the stage. */
export const spanFor = (room: Room): number => Math.min(1500, Math.hypot(room.stage.width, room.stage.height) * 1.15);

/** Few places: five on the title, from which it breaks out, and three on the pane's own rim, where it starts a little later. */
export function fernRoots(o: Outline, room: Room, rng: () => number): Root[] {
  const { ink, stage, k } = room;
  const out: Root[] = [];
  /** Several ribs leave one place, spread over `fan` radians. */
  const bunch = (x: number, y: number, dir: number, fan: number, n: number, at: number) => {
    for (let i = 0; i < n; i++) out.push({ x, y, dir: dir + fan * (n > 1 ? i / (n - 1) - 0.5 : 0) + (rng() - 0.5) * 0.25, at: at + rng() * 20 });
  };
  for (const [u, side, dir, fan, n] of [[0, 0, -2.75, 1.7, 3], [0.2, -1, -1.9, 1.5, 3], [0.52, -1, -1.35, 1.5, 3], [0.8, -1, -1.2, 1.3, 3], [1, 0, -0.35, 1.9, 4]] as const) {
    // The edge point next to that place, on the outline's outer side.
    let [best, bx, by] = [Infinity, 0, 0];
    for (let i = 0; i < o.edge.length; i += EDGE) {
      const [ex, ey, nx, ny] = o.edge.subarray(i, i + 4);
      const d = Math.abs(ex - u * ink.width) + (side ? ey * 3 : Math.abs(ey - ink.height * 0.3)) - (side ? -ny : nx * (u ? 1 : -1)) * 14;
      if (d < best) [best, bx, by] = [d, ink.left + ex + nx * 2.6, ink.top + ey + ny * 2.6];
    }
    bunch(bx, by, dir, fan, n, 0);
  }
  for (const [x, y, dir, at] of [[0, 0.1, 0.2, 170], [0.3, 0, 1.5, 230], [0.68, 0, 1.9, 200]] as const) {
    const p = { x: Math.max(3, x * stage.width), y: Math.max(3, y * stage.height) };
    if (clearance(room, p.x, p.y) > 20 * k) bunch(p.x, p.y, dir, 1.3, 3, at * k);
  }
  return out;
}

/** The earliest birth in every cell (px of path); Infinity where nothing grows. */
export function birthOf(ridges: Ridges, span: number, w: number, h: number): Float32Array {
  const born = new Float32Array(w * h).fill(Infinity);
  const put = (x: number, y: number, t: number) => {
    const [cx, cy] = [Math.floor(x / CELL), Math.floor(y / CELL)];
    if (cx >= 0 && cy >= 0 && cx < w && cy < h && t < born[cy * w + cx]) born[cy * w + cx] = t;
  };
  for (let i = 0; i < ridges.count; i++) {
    const [x0, y0, x1, y1, , , t0, t1] = ridges.data.subarray(i * RIDGE, i * RIDGE + RIDGE);
    put(x0, y0, t0 * span);
    put((x0 + x1) / 2, (y0 + y1) / 2, ((t0 + t1) / 2) * span);
    put(x1, y1, t1 * span);
  }
  // A cell between two barbs is reached from its neighbours.
  const first = born.slice();
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      // One that only a late barb crosses would stay open as a hole.
      born[i] = Math.min(first[i], Math.min(first[i - 1], first[i + 1], first[i - w], first[i + w]) + CELL * 2);
    }
  }
  return born;
}
