/** Toy Story 3: the porch of the last goodbye goes on, and the title stands on it in worn wooden blocks that play alive only by themselves. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { Cubes, mul, rotate, turn, type Cube, type Pose, type Quat, type V3 } from "./bodies";
import { placeFor } from "./layout";
import { DEEP, MATERIAL, UNIFORMS } from "./material";

/** What the layer knows of the pointer; the surface does not pass it on. */
export const pointer = { x: -1e4, y: -1e4, down: false, moved: 0 };

const TWIST = [0.1, -0.05, -0.11, 0.09, 0.06, -0.09, -0.04, 0.1, -0.12];
const DEPTH = [0.02, -0.03, 0.04, 0, 0.05, -0.02, 0.03, -0.04, 0.05];
const UP: V3 = [0, 1, 0];
const SIDE: V3 = [1, 0, 0];

function play(stage: Stage): Play {
  const { scene: s, bits, time, rng } = stage;
  const place = placeFor(s);
  const { u, cam } = place;
  const [cx, horizon, focal, high] = cam;
  /** The row's faces are half a block nearer than its middle. */
  const near = (DEEP - 0.5) / DEEP;
  const x0 = ((place.left - cx) / u) * near + 0.5;
  const homes: Pose[] = TWIST.map((a, i) => {
    const [col, row] = i < 3 ? [i + 1.02 + 0.05 * (i % 2), 1] : [i - 3 + (i === 8 ? 0.1 : 0), 0];
    return { p: [x0 + col * 1.085, 0.5 + row, DEPTH[i]], q: turn(UP, a) };
  });
  const room = { left: x0 - 0.5 - Math.max(0, (place.left - 8) / u) * near, right: x0 + 5 * 1.085 + (place.whole ? 0.75 : 0.65), back: -3, front: 0.95 };
  const cubes = new Cubes(homes, room);
  const all = cubes.list;
  let [sway, swayTo] = [0, 0];
  let since = 9;
  let grabbed: { c: Cube; at: number } | null = null;
  /** While a show of its own runs nothing tidies up. */
  let show = 0;

  const onScreen = (p: V3): [number, number, number] => {
    const k = focal / (DEEP - p[2]);
    return [cx + p[0] * k, horizon + (high - p[1]) * k, k];
  };
  const dust = (x: number, y: number, much: number) => {
    bits.throw({ kind: "puff", n: Math.round(4 + 7 * much), x, y: y - 3, wide: u * 0.42, size: [4, 9 + 12 * much], speed: 34 + 46 * much, angle: -Math.PI / 2, spread: 2.6, color: [0.83, 0.68, 0.48], life: 0.95 });
  };
  cubes.hit = (c, at, speed) => {
    const [x, y] = onScreen(at);
    const much = clamp((speed - 3) / 9, 0, 1);
    if (y > place.foot + 26) return;
    if (much > 0.08) dust(x, y, much * 0.8);
    if (much > 0.35) {
      bits.throw({ kind: "crumb", n: 2 + Math.round(3 * much), x, y: y - 4, wide: 8, size: [0.9, 2], speed: 210 * much + 60, angle: -Math.PI / 2, spread: 1.6, color: rng() < 0.5 ? [0.86, 0.64, 0.36] : [0.75, 0.16, 0.1], life: 2.4 });
    }
    // The neighbours feel it.
    if (c.mode === "home" && speed > 5) for (const o of all) if (o !== c && o.mode === "home" && Math.abs(o.p[0] - c.p[0]) < 1.3) nod(o, 0.05);
  };
  const nod = (c: Cube, much: number) => {
    if (c.mode === "home") cubes.move(c, { p: [...c.p], q: [...c.q] }, { long: 0.13 + much, over: much });
  };

  /** The first block the eye meets at a point of the screen. */
  const pick = (x: number, y: number): Cube | null => {
    const o: V3 = [0, high, DEEP];
    const d: V3 = [(x - cx) / focal, -(y - horizon) / focal, -1];
    let best: Cube | null = null;
    let first = 1e9;
    for (const c of all) {
      const l = rotate(c.q, [o[0] - c.p[0], o[1] - c.p[1], o[2] - c.p[2]], true);
      const r = rotate(c.q, d, true);
      let [a, b] = [-1e9, 1e9];
      for (let i = 0; i < 3; i++) {
        const [p, q] = [(-0.52 - l[i]) / r[i], (0.52 - l[i]) / r[i]];
        a = Math.max(a, Math.min(p, q));
        b = Math.min(b, Math.max(p, q));
      }
      if (a < b && a < first) [best, first] = [c, a];
    }
    return best;
  };
  const nearest = (x: number, y: number): Cube =>
    all.reduce((m, c) => {
      const far = (o: Cube) => {
        const [a, b] = onScreen(o.p);
        return Math.hypot(a - x, b - y);
      };
      return far(c) < far(m) ? c : m;
    });

  /** The upper three need something under them. */
  const support = () => {
    for (const c of all.slice(0, 3)) {
      if (c.mode !== "home") continue;
      const held = all.slice(3).some((o) => o.mode === "home" && Math.abs(o.home.p[0] - c.home.p[0]) < 0.55);
      if (!held) cubes.push(c, [0, 0, 0], [0.2 - 0.4 * rng(), 0, 0.2 - 0.4 * rng()]);
    }
  };
  /** One by one they get up, tip over their edge and jump home: the lower row first. */
  const tidy = () => {
    let wait = 0;
    for (const c of [...all.slice(3), ...all.slice(0, 3)]) {
      if (c.mode !== "free") continue;
      const far = Math.hypot(c.p[0] - c.home.p[0], c.p[2] - c.home.p[2]);
      cubes.move(c, c.home, { wait: wait + 0.16, long: 0.4 + 0.045 * far, over: 0.75 + 0.12 * far + (c.home.p[1] > 1 ? 0.35 : 0) });
      wait += 0.13;
    }
  };

  const words = (): Pose[] =>
    homes.map((h, i) => {
      const tip: Quat = mul(turn(UP, TWIST[i] * 0.5), turn(SIDE, Math.PI / 2));
      const x = i < 3 ? h.p[0] + (i - 1) * 0.06 : x0 + (i - 3) * 1.035 + (i > 4 ? 0.42 : 0) - 0.06;
      return { p: [x, h.p[1], h.p[2]], q: tip };
    });

  const blast = (x: number, y: number, much: number, far: number) => {
    for (const c of all) {
      const [a, b] = onScreen(c.p);
      const d = Math.hypot(a - x, b - y) / u;
      const k = Math.max(0, 1 - d / far);
      if (k <= 0) continue;
      const push = clamp((a - x) / u, -1.4, 1.4);
      cubes.push(c, [push * 3.2 * much * k + (rng() - 0.5) * much, (4.6 + 3.4 * k) * much * k, (-1.6 - 2.6 * rng()) * much * k], [(rng() - 0.75) * 13 * k * much, (rng() - 0.5) * 9 * k, -push * 6 * k * much]);
    }
  };

  return {
    stroke: ({ from, to, speed, way }) => {
      since = 0;
      if (show === 0 && way < 26 && speed < 900 && !grabbed) {
        const c = pick(from.x, from.y);
        if (c && c.mode !== "moved") {
          grabbed = { c, at: stage.now() };
          cubes.free(c);
          support();
        }
      }
      if (grabbed) {
        const z = 0.75;
        const k = focal / (DEEP - z);
        grabbed.at = stage.now();
        grabbed.c.held = [clamp((to.x - cx) / k, room.left + 0.5, room.right - 0.4), clamp(high - (to.y - horizon) / k, 0.52, 5), z];
        const v = clamp((to.x - from.x) / u, -1, 1);
        grabbed.c.w[2] -= v * 2.2;
        grabbed.c.w[0] += clamp((to.y - from.y) / u, -1, 1) * 2;
        return;
      }
      // A quick hand sweeps them off.
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const long = Math.hypot(dx, dy) || 1;
      const v = clamp(speed / u, 3, 26) * 0.46;
      for (const c of all) {
        const [a, b] = onScreen(c.p);
        const t = clamp(((a - from.x) * dx + (b - from.y) * dy) / (long * long), 0, 1);
        if (Math.hypot(a - from.x - dx * t, b - from.y - dy * t) > u * 0.62) continue;
        const now = (c.v[0] * dx - c.v[1] * dy) / long;
        if (now > v * 0.5) continue;
        const off = (to.y - b) / u;
        cubes.push(c, [(dx / long) * v, Math.max(1.2, (-dy / long) * v + 0.22 * v), -1.2 - 2 * rng()], [-off * 5, (rng() - 0.5) * 5, (-dx / long) * (4 + 6 * rng()) * 0.6]);
      }
      support();
    },
    click: (go, x, y) => {
      since = 0;
      swayTo += 0.35;
      if (go === 1) {
        // Hit from the front: this one flies, its neighbours feel it.
        const c = pick(x, y) ?? nearest(x, y);
        const [a, b] = onScreen(c.p);
        blast(a, b + u * 0.25, 1, 2.3);
        support();
      } else if (go === 2) {
        // A wave: each jumps up and turns over once, the upper ones higher.
        const from = nearest(x, y).p[0];
        for (const c of all) {
          const up = c.home.p[1] > 1;
          const wait = 0.05 + Math.abs(c.home.p[0] - from) * 0.085;
          cubes.move(c, c.home, { wait, long: up ? 0.68 : 0.56, over: up ? 1.75 : 0.8, spin: c.home.p[0] < from ? -1 : 1, axis: up ? SIDE : [0, 0, -1] });
        }
      } else {
        // All of them fly, find each other in the air and say goodbye; then they are themselves again.
        show = 1;
        for (const c of all) if (c.mode === "moved") cubes.free(c);
        blast(x, Math.max(y, place.foot - u * 0.4), 1.25, 12);
        const say = words();
        time.after(0.42, () => {
          all.forEach((c, i) => cubes.move(c, say[i], { long: 0.44 + 0.03 * i, over: 0.5 + 0.5 * rng(), spin: i % 2 ? -1 : 1, axis: SIDE }));
        });
        time.after(2.05, () => {
          all.forEach((c, i) => {
            const col = i < 3 ? i + 1 : i - 3;
            cubes.move(c, homes[i], { wait: 0.06 * col, long: i < 3 ? 0.56 : 0.44, over: i < 3 ? 1.3 : 0.55 });
          });
        });
        time.after(3, () => (show = 0));
      }
    },
    alone: (n) => {
      if (show > 0 || all.some((c) => c.mode !== "home")) return;
      swayTo += 0.5;
      // Toys are alive as long as nobody touches them.
      if (n % 3 === 1) {
        const c = all[2];
        cubes.move(c, c.home, { wait: 0.18, long: 0.66, over: 1.05, spin: 1, axis: [0, 0, -1], landed: () => time.after(0.12, () => nod(all[1], 0.07)) });
      } else if (n % 3 === 2) {
        const [a, b] = [all[0], all[1]];
        cubes.move(a, b.home, { wait: 0.15, long: 0.5, over: 1.1, landed: () => time.after(0.5, () => cubes.move(a, a.home, { long: 0.5, over: 1.1 })) });
        cubes.move(b, a.home, { wait: 0.15, long: 0.5, over: 0.05, landed: () => time.after(0.5, () => cubes.move(b, b.home, { long: 0.5, over: 0.05 })) });
      } else {
        const c = all[8];
        cubes.move(c, c.home, { wait: 0.18, long: 0.6, over: 0.9, spin: 1, axis: UP });
      }
    },
    step: (dt) => {
      since += dt;
      if (grabbed && (!pointer.down || grabbed.c.mode !== "free")) {
        grabbed.c.held = null;
        grabbed = null;
        since = 0;
      }
      if (grabbed) since = 0;
      const moving = cubes.step(dt);
      if (show === 0 && since > 0.75 && all.some((c) => c.mode === "free") && (cubes.quiet() || since > 2.4)) tidy();
      const blow = swayTo - sway;
      sway += blow * (1 - Math.exp(-dt * 0.9));
      const waiting = all.some((c) => c.mode === "free");
      return moving || waiting || show > 0 || Math.abs(blow) > 0.02;
    },
    values: () => {
      const [boxes, turns, rects]: number[][] = [[], [], []];
      for (const c of all) {
        boxes.push(...c.p, 0);
        turns.push(...c.q);
        const r: [number, number, number, number] = [1e5, 1e5, -1e5, -1e5];
        for (let k = 0; k < 8; k++) {
          const d = rotate(c.q, [k & 1 ? 0.53 : -0.53, k & 2 ? 0.53 : -0.53, k & 4 ? 0.53 : -0.53]);
          const [x, y] = onScreen([c.p[0] + d[0], c.p[1] + d[1], c.p[2] + d[2]]);
          r[0] = Math.min(r[0], x - 2);
          r[1] = Math.min(r[1], y - 2);
          r[2] = Math.max(r[2], x + 2);
          r[3] = Math.max(r[3], y + 2);
        }
        rects.push(...r);
      }
      const t = s.still;
      const fade = s.phone ? 0 : 0.45 * (t.width / 0.9);
      return {
        uBox: boxes, uTurn: turns, uRect: rects, uCam: cam, uSway: sway, uShade: s.phone ? 0.33 : 0.36,
        uSeam: [place.seam, place.whole ? 14 : 70, 470, place.whole ? 0.03 * t.width : 0],
        uDeck: [420, 565, 608], uMap: s.phone ? [place.step, 145 / (place.foot + 9 - place.step)] : [t.top + (420 / 720) * t.height, 720 / t.height],
        uEnd: s.phone ? [1e4, 1e4 + 1, s.height - 60, s.height - 10] : [Math.max(place.seam + 40, t.left + fade * 0.62), Math.max(place.seam + 130, t.left + fade), Math.min(s.height * 0.8, t.top + t.height * 0.85), Math.min(s.height * 0.965, t.top + t.height * 0.99)],
      };
    },
  };
}

export const WOODEN_BLOCKS: SurfaceSpec = {
  id: "wooden-blocks", picture: "zz1mS1itLl43k6CCf9SQOU0a1Z0",
  people: [
    [0, 0.72], [0, 0.34], [0.04, 0.37], [0.09, 0.42], [0.112, 0.25], [0.14, 0.18], [0.17, 0.24], [0.178, 0.42], [0.21, 0.44], [0.24, 0.44], [0.3, 0.46], [0.31, 0.39], [0.35, 0.3], [0.42, 0.29], [0.455, 0.32], [0.43, 0.5],
    [0.5, 0.75], [0.53, 0.48], [0.6, 0.4], [0.63, 0.31], [0.69, 0.3], [0.74, 0.31], [0.8, 0.36], [0.82, 0.43], [0.88, 0.43], [0.92, 0.4], [0.96, 0.38], [1, 0.45], [1, 0.73],
    [0.75, 0.78], [0.62, 0.77], [0.47, 0.79], [0.46, 1], [0.33, 1], [0.29, 0.8], [0.24, 0.69], [0.12, 0.7],
  ],
  material: MATERIAL, uniforms: UNIFORMS, letters: "mine", heal: 0, rim: 0, alone: [0.45, 21, 32], play,
  area: (s) => {
    const { seam } = placeFor(s);
    return s.phone ? { left: 0, top: 0, width: s.width, height: s.height } : { left: 0, top: 0, width: Math.min(s.width, Math.max(seam + 140, s.still.left + 0.5 * s.still.width)), height: s.height };
  },
};
