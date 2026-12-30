/** V for Vendetta: a floor full of black dominoes in front of him. One push opens a red V; the title is part of the chain. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { Chain, DOMINO, LETTERS, type Camera, type Grid, type Lies } from "./chain";
import { BOXES, MATERIAL } from "./material";

/** A domino at the hero's foot is this high, one at the far end that high, css px. */
const NEAR = 92;
const FAR = 20;

function lay(s: SurfaceScene, full: boolean, most: { cols: number; rows: number }): { cam: Camera; grid: Grid; top: number } {
  const top = full ? Math.max(0, s.ink.top - (s.phone ? 150 : 230)) : 0;
  const near = s.phone ? 58 : NEAR;
  const high = (s.height - top) / (near - FAR);
  const cam = { x: s.width * (full ? 0.6 : 0.58), y: top - FAR * high, far: s.phone ? 560 : 640, high };
  const z = (y: number) => (cam.far * high) / (y - cam.y);
  const [first, last] = [z(s.height) - 1, z(top + 4)];
  const right = full ? s.width : s.width * 0.72;
  const left = ((-20 - cam.x) * last) / cam.far;
  return {
    cam, top,
    grid: {
      left, near: first, rows: Math.min(most.rows, Math.ceil((last - first) / DOMINO.step)),
      cols: Math.min(most.cols, Math.ceil((((right - cam.x) * last) / cam.far - left) / DOMINO.pitch)),
    },
  };
}

interface Letter {
  lean: number;
  speed: number;
  /** The domino behind its foot: what takes that one takes the letter. */
  cell: number;
  /** Seconds until it stands up again; below 0 it stands. */
  down: number;
  x: number;
  y: number;
}

function play(stage: Stage): Play {
  const { scene: s, field, time, rng } = stage;
  // On phones and tablets he stands in the middle of it: then the floor goes on at his other side.
  const full = s.phone || stage.toPeople(s.ink.left + s.ink.width / 2, s.ink.top + s.ink.height / 2) < 0;
  const { cam, grid, top } = lay(s, full, { cols: field.cols, rows: field.rows });
  const chain = new Chain(cam, grid);
  const n = grid.cols * grid.rows;
  const letters: Letter[] = BOXES.map(([l, t, r, b]) => {
    const [x, y] = [s.ink.left + ((l + r) / 2) * s.ink.width, s.ink.top + b * s.ink.height];
    return { lean: 0, speed: 0, cell: chain.at(x, y - 8), down: -1, x, y: s.ink.top + ((t + b) / 2) * s.ink.height };
  });
  const show = () => {
    for (let i = 0; i < n; i++) field.data[(chain.row(i) * field.cols + (i % grid.cols)) * 4] = chain.angle[i];
    // `used` stays empty: these are angles, not dents.
    field.dirty = { from: 0, to: grid.rows - 1 };
  };
  show();

  /** The middle of the V stands up first, its two strokes last. */
  const vee = (x0: number, r0: number): Lies => {
    const gx = ((x0 - cam.x) * (grid.near + r0 * DOMINO.step)) / cam.far;
    return (i) => {
      const r = chain.row(i);
      const half = Math.max(0.6, (r - r0) * DOMINO.pitch * 0.5);
      const x = grid.left + ((i % grid.cols) + 0.5 + 0.5 * (r & 1)) * DOMINO.pitch;
      const edge = clamp(Math.abs(x - gx) / half, 0, 1);
      return 0.55 + 1.7 * edge ** 2.2 + 0.25 * edge * rng();
    };
  };
  const open = (x: number, y: number) => {
    const i = chain.at(x, y);
    chain.tip(i, vee(chain.sx[i], chain.row(i)));
  };
  /** Within a circle that grows from x, y: `much` tells what happens to each. */
  const ring = (x: number, y: number, far: number, seconds: number, each: (i: number, d: number) => void) => {
    let was = -1;
    time.over(seconds, (t) => {
      const now = far * t;
      // Lower on the screen is nearer: the circle lies on the floor.
      for (let i = 0; i < n; i++) {
        const d = Math.hypot(chain.sx[i] - x, (chain.sy[i] - y) * 1.5);
        if (d > was && d <= now) each(i, d);
      }
      was = now;
    });
  };
  const brief: Lies = () => 1.05;

  return {
    stroke: ({ from, to }) => {
      const wide = s.phone ? 20 : 24;
      const [ex, ey] = [to.x - from.x, to.y - from.y];
      const long = ex * ex + ey * ey || 1;
      for (let i = 0; i < n; i++) {
        const [px, py] = [chain.sx[i] - from.x, chain.sy[i] - from.y];
        if (Math.abs(px) > Math.abs(ex) + wide || Math.abs(py) > Math.abs(ey) + wide) continue;
        const t = clamp((px * ex + py * ey) / long, 0, 1);
        if (Math.hypot(px - ex * t, py - ey * t) < wide && chain.standing(i)) chain.tip(i, brief);
      }
    },
    click: (go, x, y) => {
      const low = clamp(y, top + 40, s.height - 6);
      if (go === 1) {
        // Whatever lies there jumps up, then the V opens from below the hand (on phones from the foot: he hides the rest).
        ring(x, low, 190, 0.2, (i) => chain.up(i, 0));
        time.after(0.3, () => open(x, full ? s.height - 8 : Math.min(s.height - 4, low + 46)));
      } else if (go === 2) {
        ring(x, low, Math.hypot(s.width * 0.7, s.height * 1.5), 1.25, (i) => {
          chain.up(i, 0);
          chain.tip(i, () => 0.12);
        });
      } else {
        // Everything goes, the letters too; then all stand up but one great V.
        const [ax, ay, h] = [s.width * (s.phone ? 0.5 : 0.36), s.height - 8, s.width * (s.phone ? 0.46 : 0.29)];
        const lies: Lies = (i) => {
          const k = clamp((ay - chain.sy[i]) / (ay - top - 30), 0, 1);
          const stroke = Math.abs(Math.abs(chain.sx[i] - ax) - h * k);
          return stroke < (s.phone ? 20 : 44) ? 2.6 + 0.5 * k : 0.75 + 0.35 * rng();
        };
        const far = Math.hypot(s.width, s.height * 1.5);
        ring(x, low, far, 0.75, (i) => {
          chain.up(i, 0, 0.1);
          chain.tip(i, lies);
        });
        for (const l of letters) {
          time.after(0.1 + (0.75 * Math.hypot(l.x - x, (l.y - low) * 1.5)) / far, () => {
            l.down = 0.62;
            l.speed = 2.5;
          });
        }
      }
    },
    alone: (turn) => {
      if (full) open(s.width * (turn === 1 ? 0.5 : 0.2 + 0.6 * rng()), s.height - 10);
      else open(s.width * (turn === 1 ? 0.385 : 0.2 + 0.24 * rng()), s.height * 0.985);
    },
    step: (dt) => {
      const before = letters.map((l) => chain.standing(l.cell));
      const busy = chain.step(dt);
      if (busy) show();
      let moving = false;
      letters.forEach((l, i) => {
        // The chain runs through the title: a letter that is hit only nods.
        if (before[i] && !chain.standing(l.cell) && l.down < 0) l.speed += 2.6;
        if (l.down >= 0) {
          l.speed += (4 + 34 * Math.sin(l.lean)) * dt;
          l.lean += l.speed * dt;
          if (l.lean > 1.42) {
            l.lean = 1.42;
            l.speed *= -0.22;
          }
          l.down -= dt;
        } else {
          l.speed += (-150 * l.lean - 15 * l.speed) * dt;
          l.lean += l.speed * dt;
          if (Math.abs(l.lean) < 0.0015 && Math.abs(l.speed) < 0.02) l.lean = l.speed = 0;
        }
        if (l.lean !== 0 || l.down >= 0) moving = true;
      });
      return busy || moving;
    },
    values: () => ({
      uCam: [cam.x, cam.y, cam.far, cam.high], uGrid: [grid.left, grid.near, grid.cols, grid.rows], uLean: letters.map((l) => l.lean),
      uWall: full ? [1, top, 1, top + 150] : [s.width * 0.56, 0, s.width * 0.5, 150],
      uText: s.phone ? [0, 40] : [0, 90], uEnd: full ? [s.width + 50, s.width + 90] : [s.width * 0.62, s.width * 0.7],
    }),
  };
}

export const DOMINOES: SurfaceSpec = {
  id: "dominoes", picture: "4vU0t17acqu8eeV3KypxD5QUpyZ",
  people: [
    [0.1, 1], [0.15, 0.86], [0.2, 0.69], [0.26, 0.48], [0.31, 0.37], [0.42, 0.29], [0.425, 0.2], [0.43, 0.09], [0.4, 0.075], [0.3, 0.03], [0.27, 0],
    [0.79, 0], [0.76, 0.04], [0.66, 0.08], [0.68, 0.28], [0.78, 0.36], [0.84, 0.52], [0.9, 0.75], [0.95, 1],
  ],
  material: MATERIAL,
  uniforms: { uCam: "vec4", uGrid: "vec4", uLean: `float[${LETTERS}]`, uWall: "vec4", uText: "vec2", uEnd: "vec2" },
  letters: "mine", heal: 0, rim: 0, alone: [0.7, 9, 22], follow: true, play,
};
