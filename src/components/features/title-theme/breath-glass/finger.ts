/** What a finger does to a misted pane (pure): it wipes, pushes water to its sides, and leaves drops where it lifts. */
import { between, type Rng } from "../kit";
import type { Track, Water, World } from "./water";

export interface Mark {
  x: number;
  y: number;
}

export interface Finger {
  /** Sets it down. Nothing is wiped until it moves. */
  down: (x: number, y: number) => void;
  /** Moves it; `out` gets what it wiped. */
  move: (x: number, y: number, world: World, water: Water, out: Track[]) => void;
  /** Lifts it: the water it pushed along stays there as a drop. */
  up: (world: World, water: Water) => void;
  readonly touching: boolean;
  /** Where strokes ran, for the water that comes out of them later. */
  readonly marks: Mark[];
  forget: () => void;
}

/** `r` half its width; `wet` how much water it moves (a light touch pushes little). */
export function createFinger(rng: Rng, r: number, wet: number): Finger {
  let at: Mark | null = null;
  let load = 0;
  let edge = 5;
  let sag = 60;
  const marks: Mark[] = [];
  return {
    marks,
    get touching() {
      return at !== null;
    },
    down(x, y) {
      at = { x, y };
      load = 0;
    },
    move(x, y, world, water, out) {
      if (!at) return;
      const way = Math.hypot(x - at.x, y - at.y);
      if (way < 1.5) return;
      const n = Math.max(1, Math.ceil(way / 9));
      const [dx, dy] = [(x - at.x) / way, (y - at.y) / way];
      for (let i = 1; i <= n; i++) {
        const [px, py] = [at.x + ((x - at.x) * i) / n, at.y + ((y - at.y) * i) / n];
        const mist = world.mist(px, py) * (1 - world.quiet(px, py));
        const step = way / n;
        load += step * mist * wet * 0.013;
        edge -= step * (0.25 + mist);
        sag -= step * mist * wet;
        if (edge < 0 && mist > 0.12) {
          edge = between(rng, 3, 15);
          const side = rng() < 0.5 ? 1 : -1;
          const off = r * between(rng, 0.94, 1.16) * side;
          water.bead(px - dy * off, py + dx * off, between(rng, 0.7, 1.1 + 1.3 * mist * wet));
        }
        // The low side of a slanting or level stroke collects until it gives way.
        if (sag < 0 && mist > 0.25) {
          sag = between(rng, 70, 190);
          const low = Math.abs(dx) > 0.25 ? Math.sign(dx) : 0;
          if (low) water.gather(px - dy * r * low, py + dx * r * low + 1.5, between(rng, 3.4, 5.6));
        }
        if (marks.length === 0 || Math.hypot(marks[marks.length - 1].x - px, marks[marks.length - 1].y - py) > 16) marks.push({ x: px, y: py + r * 0.7 });
        if (marks.length > 260) marks.shift();
      }
      out.push({ x0: at.x, y0: at.y, x1: x, y1: y, r });
      at = { x, y };
    },
    up(world, water) {
      if (at && load > 0.45 && world.quiet(at.x, at.y) < 0.4) water.gather(at.x + between(rng, -3, 3), at.y + r * 0.9, Math.min(7.2, 3.2 + load * 1.3), 1.6);
      at = null;
      load = 0;
    },
    forget: () => void (marks.length = 0),
  };
}
