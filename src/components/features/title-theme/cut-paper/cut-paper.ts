import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { CELLS, CLOUDS, LETTERS, MATERIAL, RIDGES, SCRAPS, TREES } from "./material";
import { Cut, Heap, TICK_S, type Pose } from "./pieces";

export const PICTURE = "7uihCghJiyYFTXSh1BOPdHQN8xK";

type Four = readonly [number, number, number, number];

export interface Stand {
  /** Base height, how wavy, x from where it falls away, how fast; the mountains: foot, height, top at x, half width. */
  ridges: readonly Four[];
  /** Foot x, y, height, unused. */
  trees: readonly Four[];
  /** Middle x, y, half width, height. */
  clouds: readonly Four[];
}

const NONE = 9999;

/** Where every sheet lies. Desktop: they carry on what the still shows at its left edge and run out behind the sign. */
export function standOf(s: SurfaceScene): Stand {
  const { still, ink, width: w, height: h, texts } = s;
  if (s.phone) {
    const foot = still.top + still.height;
    const front = Math.min(foot - 4, ink.top - 12);
    // Behind the letters, so that its white edge keeps off the tagline.
    const lower = Math.max(ink.top + ink.height * 0.56, front + 50);
    const far = w + 400;
    return {
      ridges: [[NONE, 0, 0, 1], [NONE, 0, 0, 1], [NONE, 0, 0, 1], [NONE, 0, 0, 1], [front - 24, 4, far, 0], [front, 5, far, 0], [lower, 5, far, 0]],
      trees: [[w * 0.055, front + 8, 66, 0], [w * 0.955, front + 10, 74, 0], [w * 0.15, front + 10, 38, 0], [w * 0.87, front + 12, 40, 0]],
      clouds: [[0, 0, 0, 0], [0, 0, 0, 0]],
    };
  }
  const [x, k, u] = [still.left, still.width / 960, still.height];
  const at = (v: number) => still.top + v * u;
  const words = Math.min(...texts.map((t) => t.top), h);
  const front = clamp(words - 17, h * 0.5, h * 0.7);
  const fall = (from: number, by: number, over: number): readonly [number, number] => [x + from * k, (by * u) / (over * k) ** 2];
  return {
    ridges: [
      [at(0.57), 0.465 * u, x - 50 * k, 132 * k], [at(0.345), 13 * k, ...fall(4, 0.265, 92)], [at(0.455), 11 * k, ...fall(12, 0.155, 62)],
      [at(0.592), 52 * k, x + 10 * k, 0], [at(0.602), 7 * k, ...fall(16, 0.4, 170)], [front, 8 * k, ...fall(-8, 0.37, 142)], [Math.max(at(0.83), front + 90), 9 * k, ...fall(-190, 0.17, 210)],
    ],
    trees: [[x + 22 * k, at(0.7), 236 * k, 0], [30 * k, front + 26, 214 * k, 0], [x - 62 * k, at(0.66), 128 * k, 0], [118 * k, front + 24, 118 * k, 0]],
    clouds: [[x - 178 * k, at(0.1), 80 * k, 40 * k], [x * 0.16, at(0.16), 96 * k, 44 * k]],
  };
}

/** How far each ridge follows the hand, css px. */
const DEPTH = [3, 6, 10, 14, 20, 30, 42] as const;
/** The ridge a tree stands on. */
const GROUND = 4;

function play({ scene: s, rng, bits, toLetters }: Stage): Play {
  const { width: w, height: h, phone, ink } = s;
  const stand = standOf(s);
  const k = phone ? 0.5 : s.still.width / 960;
  const many = (n: number) => Array.from({ length: n }, () => new Cut(rng));
  const [ridges, trees, clouds, letters] = [many(RIDGES), many(TREES), many(CLOUDS), many(LETTERS)];
  const sky = new Cut(rng);
  const all = [...ridges, ...trees, ...clouds, ...letters, sky];
  const heap = new Heap(SCRAPS, phone ? 11 : 19);
  const middles = CELLS.map(([a, b, c, d]) => ({
    x: ink.left + ((Math.max(a, 0) + Math.min(c, 1)) / 2) * ink.width, y: ink.top + ((Math.max(b, 0) + Math.min(d, 1)) / 2) * ink.height,
    w: ((Math.min(c, 1) - Math.max(a, 0)) / 2) * ink.width, h: ((Math.min(d, 1) - Math.max(b, 0)) / 2) * ink.height,
  }));
  /** How far down a letter may go before it lies under the words. */
  const words = Math.min(...s.texts.map((t) => t.top), h);
  const deep = middles.map((m) => Math.max(4, words - m.y - m.h - 4));
  let late = 0;
  let slide = 0;
  let toSlide = 0;
  let idle = 99;
  let held = -1;
  let grip = { x: 0, y: 0 };
  let snow = 0;
  let falls = 0;
  let sweep = -1;
  let bare = 0;
  let hand = { x: 0, y: 0 };

  const back = (c: Cut, wait: number) => c.go({}, 6, { wait, pace: "both", hop: 1, after: true });
  /** A letter jumps where it stands. */
  const jump = (i: number, wait: number, high = 1) => {
    if (letters[i].busy || i === held) return;
    const side = rng() < 0.5 ? -1 : 1;
    letters[i].go({ y: -26 * k * high, turn: 0.16 * side, lift: 1 }, 3, { wait, pace: "out" });
    letters[i].go({ y: 0, turn: -0.07 * side }, 3, { pace: "in", after: true });
    letters[i].go({}, 1, { hop: 0, after: true });
  };
  const nudge = (c: Cut, by: Partial<Pose>, wait = 0) => {
    if (c.busy) return;
    c.go(by, 2, { wait, pace: "out", hop: 0.6 });
    c.go({ x: -(by.x ?? 0) * 0.4, y: -(by.y ?? 0) * 0.3, turn: -(by.turn ?? 0) * 0.45 }, 3, { after: true, hop: 0.2 });
    c.go({}, 3, { after: true, hop: 0 });
  };
  /** The highest paper under this x: a letter, else the hill the texts lie on. */
  const groundAt = (x: number): number => {
    for (let y = ink.top - 6; y < ink.top + ink.height; y += 4) if (toLetters(x, y) < 0) return y;
    return stand.ridges[5][0] + 6;
  };
  const pour = (x: number, wide: number, n: number, wait = 0) => {
    for (let i = 0; i < n; i++) {
      const at = x + wide * (rng() + rng() - 1);
      const r = between(rng, phone ? 4.5 : 8, phone ? 8.5 : 16);
      heap.pour({ x: at, y: -14 - 60 * rng(), r, turn: rng() * 6, wait: wait + Math.floor((i / n) * 9), lie: Math.floor(between(rng, 62, 100)) }, groundAt(at));
    }
  };
  const isTree = (i: number, x: number, y: number) => {
    const [tx, ty, th] = stand.trees[i];
    return Math.abs(x - tx) < th * 0.3 && y > ty - th && y < ty;
  };

  const everything = () => {
    sweep = 0;
    held = -1;
    const order = (x: number) => Math.round(5 * clamp(1 - x / Math.max(1, s.still.left + 60), 0, 1));
    const off = (c: Cut, x: number, wait: number, by: number) => c.go({ x: -(x + by), y: between(rng, 20, 120) * k, turn: -between(rng, 0.3, 1.1), lift: 1 }, 8, { wait, pace: "in" });
    letters.forEach((c, i) => off(c, middles[i].x, order(middles[i].x), 260 * k + 60));
    trees.forEach((c, i) => off(c, stand.trees[i][0], 1 + order(stand.trees[i][0]), 260 * k));
    clouds.forEach((c, i) => c.go({ y: -h * 0.6 }, 6, { wait: 2 + i * 2, pace: "in" }));
    // The hills go one after the other, the nearest first.
    ridges.forEach((c, i) => c.go(phone ? { y: h, turn: 0.03 * ((i % 3) - 1), lift: 1 } : { x: -(s.still.left + 330 * k), y: 40 * k, turn: -0.12 - 0.05 * (i % 3), lift: 1 }, 8, { wait: 3 + (RIDGES - 1 - i), pace: "in" }));
    sky.go({ x: -(s.still.left + 40), lift: 1 }, 7, { wait: 12, pace: "in" });
    for (const one of heap.list) one.lie = Math.min(one.lie, Math.floor(rng() * 6));
    // And back, piece by piece.
    const lay = (c: Cut, from: Pose, wait: number, n = 4) => {
      c.go(from, 1, { wait, hop: 0, after: true });
      c.go({ turn: from.turn * -0.12 }, n, { pace: "out", hop: 1, after: true });
      c.go({}, 1, { hop: 0, after: true });
    };
    const first = phone ? 1 : 11;
    const over = (n: number): Pose => ({ x: -(s.still.left + 260 * k) * n, y: 0, turn: -0.06, lift: 1 });
    lay(sky, over(1), first, 5);
    ridges.forEach((c, i) => lay(c, phone ? { x: 0, y: h * 0.8, turn: 0.1, lift: 1 } : i % 2 ? over(1) : { x: -40 * k, y: h * 0.75, turn: 0.12, lift: 1 }, first + 5 + i * 3 - (3 + (RIDGES - 1 - i)) + 8, 4));
    trees.forEach((c, i) => lay(c, { x: 0, y: -h * 1.05, turn: 0.5 - 0.3 * i, lift: 1 }, first + 24 + i * 2, 4));
    clouds.forEach((c, i) => lay(c, { x: 0, y: -h * 0.6, turn: 0.1, lift: 0.6 }, first + 24 + i * 3, 5));
    letters.forEach((c, i) => lay(c, { x: between(rng, -60, 60) * k, y: -h * 0.85, turn: between(rng, -0.9, 0.9), lift: 1 }, first + 16 + i * 2, 4));
  };

  /** One picture of the film. */
  const tick = () => {
    for (const c of all) c.tick();
    heap.tick(h + 30);
    if (falls > 0) {
      falls--;
      snow += (phone ? 5.5 : 9) * clamp(falls / 14, 0.12, 1);
    }
    slide += (toSlide - slide) * 0.42;
    if (Math.abs(toSlide - slide) < 0.012) slide = toSlide;
    if (idle > 0.9) toSlide = 0;
    if (held >= 0) {
      const c = letters[held];
      if (idle > 0.5) {
        // Dropped where it is; a while later somebody puts it back.
        c.go({ x: c.x, y: Math.min(c.y + 9 * k, deep[held]), turn: c.turn * 0.4 }, 2, { pace: "in", hop: 0 });
        back(c, 14);
        held = -1;
      } else {
        const m = middles[held];
        const [dx, dy] = [hand.x - grip.x - m.x, hand.y - grip.y - m.y];
        const far = Math.min(1, (phone ? 70 : 150) / Math.max(1, Math.hypot(dx, dy)));
        c.set({ x: dx * far, y: Math.min(dy * far, deep[held]), turn: clamp((dx * far - c.x) * 0.012, -0.35, 0.35) + (rng() - 0.5) * 0.05, lift: 1 });
      }
    }
    if (sweep >= 0) {
      sweep++;
      bare = all.some((c) => c.busy) ? 1 : 0;
      if (!bare) sweep = -1;
    }
  };

  return {
    stroke: ({ from, to, speed, way }) => {
      idle = 0;
      hand = to;
      if (sweep >= 0) return;
      toSlide = clamp((to.x / (phone ? w : Math.max(s.still.left, 1)) - 0.5) * 2, -1, 1);
      const fast = speed > 750;
      letters.forEach((c, i) => {
        const m = middles[i];
        const inside = Math.abs(to.x - m.x - c.x) < m.w + 6 && Math.abs(to.y - m.y - c.y) < m.h + 6;
        if (!inside || i === held) return;
        if (fast && way > 30) {
          if (c.busy && c.lift > 0) return;
          // Knocked out of the row.
          const [dx, dy] = [to.x - from.x, to.y - from.y];
          const n = Math.max(1, Math.hypot(dx, dy));
          const by = between(rng, 34, 74) * k;
          c.go({ x: (dx / n) * by, y: Math.min((dy / n) * by + between(rng, -34, 30) * k, deep[i]), turn: between(rng, -0.55, 0.55) }, 4, { pace: "out" });
          back(c, 16 + i * 2);
        } else if (!fast && held < 0 && way > 14 && !c.busy) {
          held = i;
          grip = { x: to.x - m.x, y: to.y - m.y };
        }
      });
      trees.forEach((c, i) => isTree(i, to.x, to.y) && nudge(c, { turn: clamp((to.x - from.x) * 0.02, -0.24, 0.24), x: clamp(to.x - from.x, -14, 14) * k }));
      clouds.forEach((c, i) => {
        const [cx, cy, cw, ch] = stand.clouds[i];
        if (Math.abs(to.x - cx) < cw && Math.abs(to.y - cy) < ch) nudge(c, { x: clamp((to.x - from.x) * 2, -40, 40) * k, turn: 0.05 });
      });
    },
    click: (go, x, y) => {
      if (sweep >= 0) return;
      if (go === 3) return everything();
      falls = Math.max(falls, 30);
      // What lies there jumps, the rest of the row looks up after it.
      const near = middles.map((m, i) => ({ i, d: Math.hypot(m.x - x, m.y - y) })).sort((a, b) => a.d - b.d);
      const wide = go === 1 ? 74 * k : ink.width * 0.52;
      const px = clamp(x, ink.left + 8, w - 20);
      if (go === 1) {
        pour(px, wide, 17);
        near.slice(0, 3).forEach(({ i }, n) => jump(i, 9 + n, 0.7));
      } else {
        pour(ink.left + ink.width / 2, wide, SCRAPS - 6);
        letters.forEach((_, i) => jump(i, i, 1.1));
        ridges.forEach((c, i) => nudge(c, { y: (6 + i * 2) * k * (i % 2 ? 1 : -1), x: 4 * i * k }, i));
      }
      trees.forEach((c, i) => nudge(c, { turn: 0.09 * (i % 2 ? 1 : -1) * go }, i * 2));
      clouds.forEach((c, i) => nudge(c, { x: (i % 2 ? 26 : -26) * k, y: 6 * k }, i));
      bits.throw({ kind: "crumb", n: 5 * go, x, y, wide: 10, size: [1.5, phone ? 2.6 : 3.8], speed: 260, angle: -Math.PI / 2, spread: 1.4, color: [0.96, 0.76, 0.2], life: 1.2 });
    },
    alone: (turn) => {
      falls = Math.max(falls, 52);
      if (sweep >= 0) return;
      clouds.forEach((c, i) => {
        if (c.busy) return;
        c.go({ x: (i ? -22 : 26) * k, turn: 0.02 }, 20, { pace: "both", hop: 0 });
        c.go({}, 20, { pace: "both", hop: 0, after: true });
      });
      trees.forEach((c, i) => nudge(c, { turn: 0.075 * (i % 2 ? 1 : -1) }, 6 + i * 5));
      const i = (turn * 4 + 3) % LETTERS;
      jump(i, 4);
      jump((i + 5) % LETTERS, 22);
    },
    step: (dt) => {
      idle += dt;
      late += dt;
      if (late > 0.4) late = TICK_S;
      while (late >= TICK_S) {
        late -= TICK_S;
        tick();
      }
      return falls > 0 || heap.list.length > 0 || held >= 0 || slide !== 0 || toSlide !== 0 || all.some((c) => c.busy);
    },
    values: () => {
      const four = (c: Cut, dx = 0): number[] => [c.x + dx, c.y, c.turn, c.lift];
      const by = (i: number) => slide * DEPTH[i] * k;
      const scraps = Array.from({ length: SCRAPS }, (_, i) => heap.list[i]);
      return {
        uRidge: stand.ridges.flat(), uRidgeAt: ridges.flatMap((c, i) => four(c, by(i))),
        uTree: stand.trees.flat(), uTreeAt: trees.flatMap((c) => four(c, by(GROUND))),
        uCloud: stand.clouds.flat(), uCloudAt: clouds.flatMap((c, i) => four(c, -8 * slide * (i + 1) * k)),
        uLetter: letters.flatMap((c) => four(c, 0)), uScrap: scraps.flatMap((o) => (o ? [o.x, o.y, o.r, o.turn] : [0, 0, 0, 0])),
        uSky: four(sky), uSnow: snow, uStep: phone ? [17, 12, 0.72] : [26 * k, 15 * k, clamp(k, 0.8, 1.3)], uBare: bare,
      };
    },
  };
}

/** South Park: the stage of coloured paper goes on under the title, and somebody moves it picture by picture. */
export const CUT_PAPER: SurfaceSpec = {
  id: "cut-paper",
  picture: PICTURE,
  // The sign on its pole, then the four of them; a thin line along the snow ties them together.
  people: [
    [0.1455, 0.786], [0.1455, 0.485], [0.069, 0.352], [0.069, 0.338], [0.148, 0.199], [0.155, 0.199], [0.234, 0.338], [0.234, 0.352], [0.1555, 0.485], [0.1555, 0.786],
    [0.2, 0.846], [0.206, 0.79], [0.208, 0.755], [0.222, 0.72], [0.205, 0.66], [0.203, 0.61], [0.215, 0.56], [0.245, 0.535], [0.25, 0.51], [0.265, 0.505], [0.279, 0.52], [0.28, 0.54],
    [0.312, 0.565], [0.327, 0.62], [0.322, 0.68], [0.303, 0.73], [0.318, 0.76], [0.322, 0.81], [0.314, 0.846], [0.365, 0.846], [0.357, 0.8], [0.365, 0.745], [0.376, 0.72], [0.36, 0.69],
    [0.346, 0.695], [0.344, 0.65], [0.36, 0.6], [0.359, 0.54], [0.371, 0.533], [0.46, 0.533], [0.472, 0.545], [0.473, 0.6], [0.488, 0.65], [0.487, 0.695], [0.47, 0.697], [0.456, 0.72], [0.468, 0.745],
    [0.475, 0.8], [0.467, 0.846], [0.517, 0.85], [0.508, 0.79], [0.496, 0.77], [0.498, 0.735], [0.525, 0.692], [0.52, 0.65], [0.535, 0.59], [0.572, 0.545], [0.61, 0.545], [0.645, 0.58], [0.66, 0.64],
    [0.657, 0.69], [0.684, 0.735], [0.684, 0.77], [0.672, 0.79], [0.668, 0.85], [0.725, 0.85], [0.722, 0.82], [0.71, 0.805], [0.72, 0.75], [0.706, 0.69], [0.703, 0.63], [0.72, 0.575], [0.75, 0.547],
    [0.785, 0.547], [0.815, 0.575], [0.83, 0.63], [0.828, 0.69], [0.815, 0.75], [0.828, 0.8], [0.81, 0.85], [0.81, 0.853], [0.2, 0.853], [0.15, 0.79],
  ],
  letters: "mine",
  heal: 0,
  rim: 0,
  alone: [0.4, 21, 32],
  uniforms: {
    uRidge: `vec4[${RIDGES}]`, uRidgeAt: `vec4[${RIDGES}]`, uTree: `vec4[${TREES}]`, uTreeAt: `vec4[${TREES}]`, uCloud: `vec4[${CLOUDS}]`, uCloudAt: `vec4[${CLOUDS}]`,
    uLetter: `vec4[${LETTERS}]`, uScrap: `vec4[${SCRAPS}]`, uSky: "vec4", uSnow: "float", uStep: "vec3", uBare: "float",
  },
  material: MATERIAL,
  play,
};
