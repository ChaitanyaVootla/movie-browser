/** Turns the state of the game into the numbers the GPU draws from. */
import { MAX_FLIERS, flowerSize, goldReach, type Game } from "./game";
import type { Bounds } from "./light";
import type { Plant } from "./plant";
import { PETAL, ROW, SPECK, type Frame, type Woods } from "./renderer";
import type { Petal } from "./rose";
import { createPose, leafCount, pose, stemRows } from "./sway";
import { NODES } from "./wood.glsl";
import { SHOOT_POINTS, STALK_POINTS } from "./plant";

export interface Filler {
  frame: Frame;
  fill: (g: Game) => Frame;
}

const put = (d: Float32Array, o: number, p: Petal, row: number, grown: number, lost: number) => {
  d.set([row, p.azimuth, p.seat, p.rise, p.length, p.width, p.open, p.bud, p.cup, p.roll, p.side, p.round, p.seed, p.ruffle, p.tint, p.order, grown, p.kind, lost, 0], o);
};

export function createFiller(g: Game): Filler {
  const { plant } = g;
  const own = plant.flowers.reduce((n, f) => n + f.petals.length, 0);
  const at = createPose(plant);
  const frame: Frame = {
    petals: new Float32Array((own + MAX_FLIERS) * PETAL), petalCount: 0, petalsNew: true,
    rows: new Float32Array((plant.flowers.length + MAX_FLIERS) * ROW), rowCount: plant.flowers.length + MAX_FLIERS,
    stems: at.stems, stemRows: stemRows(plant), leaves: at.leaves, leafCount: leafCount(plant),
    specks: new Float32Array(256 * SPECK), speckCount: 0, gold: [0, 0, 0, 0], goldOff: 0, glow: 0, settle: true,
  };
  return {
    frame,
    fill(game) {
      pose(game.sway, at);
      const { rows, petals, specks } = frame;
      const n = plant.flowers.length;
      plant.flowers.forEach((_, i) => {
        const [p, q] = [game.sway.flowerAt[i], game.sway.flowerQ[i]];
        rows.set([p[0], p[1], p[2], flowerSize(game, i), q[0], q[1], q[2], q[3], game.blooms[i].open, 0, 1, 0], i * ROW);
      });
      game.fliers.forEach((f, i) => rows.set([f.at[0], f.at[1], f.at[2], f.size * (1 - (f.gold ? 0.42 : 0.24) * f.loose) * Math.min(1, f.show * 1.4), f.q[0], f.q[1], f.q[2], f.q[3], f.open, f.loose, 1, 0], (n + i) * ROW));
      frame.petalsNew = game.petalsNew || game.fliers.length > 0;
      if (frame.petalsNew) {
        let c = 0;
        plant.flowers.forEach((f, i) => f.petals.forEach((p, k) => {
          const grown = game.blooms[i].grown[k];
          if (grown > 0.01) put(petals, c++ * PETAL, p, i, 0.35 + 0.65 * grown, 0);
        }));
        game.fliers.forEach((f, i) => put(petals, c++ * PETAL, f.petal, n + i, 1, f.gold ? 2 : 1));
        frame.petalCount = c;
        game.petalsNew = false;
      }
      let s = 0;
      for (const d of game.specks) {
        if (s >= 256) break;
        const t = d.life / d.span;
        const a = Math.min(1, (1 - t) * 8) * Math.min(1, t * 2.4) * (d.kind ? 0.9 : 0.62 + 0.38 * Math.sin(d.life * 9 + d.size * 40));
        specks.set([d.at[0], d.at[1], d.at[2], d.size, d.v[0] * 0.007, d.v[1] * 0.007, a, d.kind], s++ * SPECK);
      }
      frame.speckCount = s;
      const { on, off, glow } = goldReach(game);
      const from = game.gold?.at ?? [0, 0, 0];
      frame.gold = [from[0], from[1], from[2], on];
      frame.goldOff = off;
      frame.glow = glow;
      frame.settle = !game.busy;
      return frame;
    },
  };
}

export function woodsOf(p: Plant): Woods {
  const stem = (row: number, n: number, young: number) => [row, n, young, (row * 0.37) % 1, -1, 0, 0, 0];
  const short: number[] = [];
  p.shoots.forEach((s, i) => short.push(...stem(1 + i, SHOOT_POINTS, s.young)));
  p.sprays.forEach((s, i) => short.push(...stem(1 + p.shoots.length + i, STALK_POINTS, s.young)));
  const thorns: number[] = [];
  for (const t of p.thorns) thorns.push(1 + t.on, t.on < 0 ? NODES : SHOOT_POINTS, t.on < 0 ? 0 : 0.8, 0, t.at, t.side, t.size, t.hook);
  return { long: new Float32Array(stem(0, NODES, 0)), short: new Float32Array(short), thorns: new Float32Array(thorns) };
}

/** The room the plant takes, moving included. */
export function boundsOf(p: Plant, k: number): Bounds {
  const b: Bounds = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  const add = (v: readonly number[], r: number) => {
    for (let c = 0; c < 3; c++) {
      b.min[c] = Math.min(b.min[c], v[c] - r);
      b.max[c] = Math.max(b.max[c], v[c] + r);
    }
  };
  p.stem.points.forEach((v) => add(v, 24 * k));
  p.flowers.forEach((f) => add(p.shoots[f.shoot].points[SHOOT_POINTS - 1], Math.max(f.size, 40 * k) * 1.25));
  p.sprays.forEach((s) => add(s.points[STALK_POINTS - 1], 46 * k));
  return b;
}
