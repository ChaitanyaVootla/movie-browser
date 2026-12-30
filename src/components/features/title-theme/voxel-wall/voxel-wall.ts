/** Ready Player One: the picture breaks up into thousands of lit cubes, and the title is built of them. */
import { clamp, type Rect } from "../kit/geometry";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { CHANNELS } from "../kit/surface/field";
import { Cubes } from "./cubes";
import { intoPicture, planFor, posesFor } from "./layout";
import { COPPER, CRYSTAL, GOLD, JADE } from "./letters";
import { MATERIAL, UNIFORMS } from "./material";

const LIGHTS: Readonly<Record<number, readonly [number, number, number]>> = {
  [COPPER]: [1, 0.62, 0.35], [JADE]: [0.42, 1, 0.72], [CRYSTAL]: [0.7, 0.9, 1], [GOLD]: [1, 0.84, 0.42],
};

function play(stage: Stage): Play {
  const { scene: s, field, bits, time, rng } = stage;
  const p = planFor(s);
  const poses = posesFor(s, p);
  const a = p.size;
  /** The picture is above, not beside. */
  const flat = p.from[3] < s.height * 0.7;
  const wall = new Cubes(p.cols, p.rows, a, p.left, p.up, poses.title, poses.free, rng);
  const all = Math.hypot(s.width, s.height);
  let kind = CRYSTAL;
  let show = false;
  /** The kit's field carries the cubes to the graphics card: one of its cells a cube. `used` stays null, so it never heals them. */
  const send = () => {
    wall.write(field.data, field.data.length / CHANNELS / field.rows);
    field.dirty = { from: 0, to: Math.min(field.rows, p.rows) - 1 };
  };
  send();
  /** Where the wall can be touched; from the picture it comes in at the edge. */
  const onWall = (x: number, y: number): [number, number] => {
    if (intoPicture(p, x, y) < 0.5) return [x, y];
    const [lx, wx, ly, wy] = p.from;
    return ly < s.height ? [x, (ly + wy) / 2] : [(lx + wx) / 2, y];
  };
  const sparks = (x: number, y: number, n: number, of: number, wide = a * 2) =>
    bits.throw({ kind: "spark", n, x, y, wide, size: [1.6, 3.4], speed: 150, angle: -Math.PI / 2, spread: 1.1, color: LIGHTS[of], life: 0.7 });
  const ring = (x: number, y: number, of: number, kick: number, light: number, reach = all, speed = 620) => wall.ring({ x, y, kind: of, kick: kick * a, light, reach, speed });

  return {
    stroke: ({ from, to, speed }) => {
      wall.push(from.x, from.y, to.x, to.y, a * (s.phone ? 3.4 : 2.6), a * 2.6, kind);
      if (speed > 900 && rng() < 0.2) sparks(to.x, to.y, 2, kind);
    },
    click: (go, cx, cy) => {
      const [x, y] = onWall(cx, cy);
      if (go === 1 || show) {
        kind = show ? GOLD : COPPER;
        wall.push(x, y, x, y, a * 5.2, a * 3.6, kind, 0.3);
        ring(x, y, kind, 17, 1);
        time.after(0.32, () => ring(x, y, kind, 8, 0.6, all * 0.45));
        sparks(x, y, 7, kind);
      } else if (go === 2) {
        // The next level: steps rise round the hand.
        kind = JADE;
        wall.climb({ x, y, steps: 5, wide: a * 2.5, high: a * 0.62, at: 0.09, stay: 0.75, kind });
        time.after(1.15, () => ring(x, y, JADE, 14, 0.9));
        sparks(x, y, 8, kind, a * 5);
      } else {
        // The last one: the wall gives away what is hidden in it.
        kind = CRYSTAL;
        show = true;
        const { x: ex, y: ey, beside } = p.egg;
        wall.push(x, y, x, y, a * 4, a * 3, CRYSTAL, 0.2);
        wall.ring({ x, y, kind: CRYSTAL, kick: 9 * a, light: 0.9, reach: all * 1.3, speed: 1150, pose: poses.egg });
        const back = beside ? 3.1 : 1.35;
        if (beside) for (const t of [0.75, 1.7]) time.after(t, () => ring(ex, ey, GOLD, 7, 0.6, all * 0.5, 420));
        time.after(back, () => {
          wall.ring({ x: ex, y: ey, kind: GOLD, kick: 20 * a, light: 1, reach: all * 1.3, speed: 900, pose: poses.title });
          sparks(ex, ey, 14, GOLD, a * 9);
        });
        // The three keys.
        [COPPER, JADE, CRYSTAL].forEach((k, i) => time.after(back + 0.3 + 0.28 * i, () => ring(ex, ey, k, 7, 0.8, all, 760)));
        time.after(back + 0.9, () => (show = false));
      }
    },
    alone: (n) => {
      if (show) return;
      // The light of the headset runs over the wall.
      const [x, y] = flat ? [p.eye[0], p.from[3]] : [p.from[1], s.height * 0.3];
      ring(x, y, n === 1 ? CRYSTAL : 1 + (n % 3), 10, 0.75, all, s.phone ? 260 : 540);
    },
    step: (dt) => {
      const on = wall.step(dt);
      send();
      return on || show;
    },
    values: () => ({
      uGrid: [p.left, p.up, a, 0], uMany: [p.cols, p.rows], uEye: p.eye,
      uReach: [wall.top + 0.5, wall.low - 0.5], uFrom: p.from,
      uFoot: [s.height * (s.phone ? 0.86 : 0.78), s.height * 0.985],
    }),
  };
}

export const VOXEL_WALL: SurfaceSpec = {
  id: "voxel-wall", picture: "1fZ7dWmgOMeBhTY4bXogbv3AMxw",
  people: [
    [0.21, 0.02], [0.3, 0], [0.62, 0], [0.63, 0.22], [0.66, 0.25], [0.67, 0.5], [0.6, 0.56], [0.55, 0.72], [0.66, 0.86], [0.72, 1], [0.18, 1], [0.22, 0.86], [0.3, 0.72], [0.27, 0.55], [0.215, 0.53], [0.2, 0.25], [0.225, 0.2],
  ],
  material: MATERIAL, uniforms: UNIFORMS, letters: "mine", heal: 0, rim: 0, alone: [0.5, 16, 28], play,
  area: (s): Rect => {
    const p = planFor(s);
    if (p.from[2] < s.height) return { left: 0, top: 0, width: s.width, height: s.height };
    return { left: 0, top: 0, width: clamp(p.from[1] + p.size * 2, 1, s.width), height: s.height };
  },
};
