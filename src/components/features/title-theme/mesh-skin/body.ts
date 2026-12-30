/** What lives under the skin (pure): a head on a soft spring, and others that follow it, so it bends when it turns. */
import type { Point } from "../kit/geometry";

export interface Part extends Point {
  vx: number;
  vy: number;
}

export interface Want extends Point {
  /** How stiff the pull is, 1/s: 3 = idly, 9 = at once. */
  pull: number;
}

/** Parts never fall further behind than this, css px. */
const GAP = 46;

export const createBody = (at: Point, n: number): Part[] => Array.from({ length: n }, (_, i) => ({ x: at.x - i * 26, y: at.y - i * 10, vx: 0, vy: 0 }));

/** Moves on by `dt`; true while it moves so that one sees it. */
export function moveBody(parts: Part[], want: Want, dt: number, k: number): boolean {
  let fast = 0;
  const n = Math.max(1, Math.ceil(dt / 0.012));
  const h = dt / n;
  for (let step = 0; step < n; step++) {
    parts.forEach((p, i) => {
      const lead = i === 0 ? want : parts[i - 1];
      const w = i === 0 ? want.pull : 5.5;
      // Followers want to lie behind, not in the same place.
      const [dx, dy] = [lead.x - p.x, lead.y - p.y];
      const far = Math.hypot(dx, dy) || 1;
      const keep = i === 0 ? 0 : Math.min(far, GAP * 0.6 * k);
      const [tx, ty] = [lead.x - (dx / far) * keep, lead.y - (dy / far) * keep];
      p.vx += (w * w * (tx - p.x) - 1.9 * w * p.vx) * h;
      p.vy += (w * w * (ty - p.y) - 1.9 * w * p.vy) * h;
      p.x += p.vx * h;
      p.y += p.vy * h;
    });
  }
  for (const p of parts) fast = Math.max(fast, Math.hypot(p.vx, p.vy));
  return fast > 1.5 || Math.hypot(want.x - parts[0].x, want.y - parts[0].y) > 1;
}
