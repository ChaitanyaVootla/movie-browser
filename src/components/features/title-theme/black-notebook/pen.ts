/** What the pen writes when nobody holds it (pure): jagged strokes that are no letters of any script, in the order of writing. */
import type { Mesh } from "../kit/mesh/mesh";
import { createRng } from "../kit/rng";
import { world, type Seat } from "./seat";

export const INK = 5;
/** Half the ribbon a stroke is drawn in; the ink fills only a part, so it can bleed. */
export const RIBBON = 4;

export interface Mark {
  /** Drawn px on the page. */
  from: readonly [number, number];
  to: readonly [number, number];
  /** 0..1 of the whole writing. */
  start: number;
  end: number;
  /** Half its width, drawn px. */
  wide: number;
}
export interface Blot {
  at: readonly [number, number];
  size: number;
  when: number;
}

/** Rows of the page: how far from its head, and from where to where. They go round the title, and most stand where the page's own words do not. */
export const ROWS = [
  [30, 96, 560], [229, 396, 606], [318, 462, 606],
  [344, 430, 612], [370, 452, 600], [397, 424, 610], [424, 440, 604], [451, 420, 596],
] as const;
/** So many rows on the first click. */
const FIRST = 3;

export function writing(seed = 11): { marks: Mark[]; blots: Blot[]; firstRows: number } {
  const rng = createRng(seed);
  const raw: { a: [number, number]; b: [number, number]; wide: number; time: number }[] = [];
  const blots: { at: [number, number]; size: number; time: number }[] = [];
  let clock = 0;
  let head = 0;
  ROWS.forEach(([row, left, right], r) => {
    let x = left + rng() * 14;
    const stop = right - 34 - rng() * 26;
    while (x < stop) {
      // A word: the pen stays down, up and down and across, and is torn away at its end.
      let [px, py] = [x, row - 4 - rng() * 9];
      const strokes = 7 + Math.floor(rng() * 13);
      const line = (nx: number, ny: number, wide: number) => {
        const long = Math.hypot(nx - px, ny - py);
        const time = long / (340 + 420 * rng()) + 0.006;
        raw.push({ a: [px, py], b: [nx, ny], wide, time });
        clock += time;
        [px, py] = [nx, ny];
      };
      for (let i = 0; i < strokes; i++) {
        const tall = rng() < 0.24 ? 14 + rng() * 6 : 4.5 + rng() * 5.5;
        const down = i % 2 === 0;
        const y = down ? row + 1 + rng() * (rng() < 0.16 ? 9 : 2) : row - tall;
        line(Math.min(right, px + (down ? -2 + rng() * 3.5 : 2 + rng() * 4.5)), y, down ? 0.66 + rng() * 0.5 : 0.26 + rng() * 0.26);
        if (rng() < 0.13) line(Math.min(right, px + 5 + rng() * 7), py - 4 + rng() * 8, 0.6);
      }
      if (rng() < 0.4) line(Math.min(right + 8, px + 12 + rng() * 26), row - 8 + rng() * 9, 0.45);
      if (rng() < 0.2) blots.push({ at: [px + 2, py + 1], size: 1.6 + rng() * 2.4, time: clock });
      x = px + 13 + rng() * 15;
      clock += 0.03;
    }
    if (r === FIRST - 1) {
      blots.push({ at: [px0(raw) + 4, row + 5], size: 10, time: clock });
      head = clock;
    }
  });
  blots.push({ at: [560, 356], size: 16, time: clock * 0.98 });
  let t = 0;
  const marks = raw.map(({ a, b, wide, time }) => {
    const start = t / clock;
    t += time;
    return { from: a, to: b, start, end: t / clock, wide };
  });
  return { marks, blots: blots.map((b) => ({ at: b.at, size: b.size, when: b.time / clock })), firstRows: head / clock };
}
const px0 = (raw: readonly { b: readonly [number, number] }[]) => raw[raw.length - 1].b[0];

/** Lays the strokes on the uppermost page. */
export function write(mesh: Mesh, seat: Seat, bone: number, { marks, blots } = writing()): void {
  const { k, n, thick } = seat;
  const corner = (a: number, b: number, wear: number, u: number, v: number) => {
    const p = world(seat, a * k, b * k, thick + 0.5 * k);
    mesh.points.push(p[0], p[1], p[2], n[0], n[1], n[2], INK, wear, u, v, bone);
  };
  const quad = () => {
    const c = mesh.points.length / 11 - 4;
    mesh.order.push(c, c + 1, c + 2, c + 1, c + 3, c + 2);
  };
  for (const { from, to, start, end, wide } of marks) {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const [wx, wy] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
    for (const [p, t] of [[from, start], [to, end]] as const) for (const side of [-1, 1]) {
      const back = p === from ? -0.8 : 0.8;
      corner(p[0] - wy * side * RIBBON + wx * back, p[1] + wx * side * RIBBON + wy * back, wide, t, side);
    }
    quad();
  }
  for (const { at, size, when } of blots) {
    const r = size * 2;
    // Wear over 2 is a blot: 2 + when it falls. Its place on the ribbon is a disc's.
    for (const y of [-1, 1]) for (const x of [-1, 1]) corner(at[0] + x * r, at[1] + y * r, 2 + when, x, y);
    quad();
  }
}
