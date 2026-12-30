/** Where the glass breaks (pure): line pieces that grow from their beginning to their end. Px on the hero. */
import type { Point } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";

export interface Piece {
  a: Point;
  b: Point;
  /** How far along the crack it begins and ends. */
  from: number;
  to: number;
  /** Width of the broken edge: below 0.9 a hair crack. */
  wide: number;
  /** Below 10: an old crack, the letters are cut there already. */
  seed: number;
  /** The crack ends here and thins out. */
  tip: boolean;
}

export interface Crack {
  pieces: Piece[];
  /** Its whole length. */
  long: number;
  /** How far it has come; the glass closes when this goes back to 0. */
  front: number;
}

/** One crack through these points. */
export function crackThrough(points: readonly Point[], wide: number, seed: number, start = 0): Piece[] {
  let way = start;
  return points.slice(1).map((b, i) => {
    const a = points[i];
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    const piece = { a, b, from: way, to: way + long, wide, seed: seed + i * 0.013, tip: i === points.length - 2 };
    way += long;
    return piece;
  });
}

export const crackOf = (pieces: Piece[], open = false): Crack => {
  const long = pieces.reduce((m, p) => Math.max(m, p.to), 0);
  return { pieces, long, front: open ? long : 0 };
};

/** A blow: rays that run out and kink, and short breaks from ray to ray round the middle. */
export function starOf(at: Point, size: number, rays: number, rings: number, rng: Rng): Crack {
  const pieces: Piece[] = [];
  const turn = rng() * Math.PI * 2;
  const lines = Array.from({ length: rays }, (_, i) => {
    let angle = turn + ((i + between(rng, -0.34, 0.34)) / rays) * Math.PI * 2;
    // Two or three run far, the others end early.
    const long = size * (i % 4 === 1 ? between(rng, 1.25, 1.9) : between(rng, 0.4, 0.95));
    const points = [{ x: at.x + Math.cos(angle) * size * 0.05, y: at.y + Math.sin(angle) * size * 0.05 }];
    const parts = i % 4 === 1 ? 3 : 2;
    for (let j = 0; j < parts; j++) {
      const last = points[points.length - 1];
      const step = (long / parts) * between(rng, 0.8, 1.2);
      points.push({ x: last.x + Math.cos(angle) * step, y: last.y + Math.sin(angle) * step });
      angle += between(rng, -0.24, 0.24);
    }
    pieces.push(...crackThrough(points, i % 4 === 1 ? 1.5 : between(rng, 1, 2.3), 10 + rng() * 80));
    return points;
  });
  /** A place on a ray, `far` px from its beginning. */
  const on = (points: readonly Point[], far: number): Point => {
    const [a, b] = points;
    const k = Math.min(1, far / Math.hypot(b.x - a.x, b.y - a.y));
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  };
  for (let i = 0; i < rings; i++) {
    const j = Math.floor(((i + rng() * 0.6) / rings) * rays * 2) % rays;
    const far = size * (i % 2 ? between(rng, 0.09, 0.15) : between(rng, 0.2, 0.32));
    const [a, b] = [on(lines[j], far), on(lines[(j + 1) % rays], far * between(rng, 0.8, 1.25))];
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    pieces.push({ a, b, from: far * 1.6, to: far * 1.6 + long, wide: between(rng, 1.2, 2.8), seed: 10 + rng() * 80, tip: false });
  }
  return crackOf(pieces);
}

/** Share of a piece that is open when the crack has come `front` px. */
export const openOf = (p: Piece, front: number): number => Math.min(1, Math.max(0, (front - p.from) / Math.max(1, p.to - p.from)));
