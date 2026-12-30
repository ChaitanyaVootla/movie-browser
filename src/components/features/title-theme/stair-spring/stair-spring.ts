/** Toy Story 2: the big steel spring walks over the title from letter to letter, end over end. Pull it, bounce it; third: once round the whole title. */
import { BIT } from "../kit/mesh/mesh-stage";
import type { MeshPlay, MeshSpec, Tools } from "../kit/mesh/run-mesh";
import { pose } from "../kit/mesh/mesh";
import { clamp, type Point } from "../kit/geometry";
import { between } from "../kit/rng";
import { coilMesh, fillCoil } from "./coil";
import { BIT_GLSL, ROOM, SKIN, UNIFORMS } from "./shaders";
import { JOINTS, place, resting, round, stands, stepping, Swing, TURNS } from "./walk";

/** Before the tall green one: the toys that matter begin here, in shares of the still. */
export const TOYS = 0.3;
const STEP = 1.16;

interface Glint {
  u: number;
  from: number;
  long: number;
  size: number;
  tint: number;
}

function play({ scene: s, time, rng, now, tops }: Tools): MeshPlay {
  const { ink, still } = s;
  const size = (() => {
    const radius = clamp(ink.height * 0.215, 13, 40);
    return { radius, thick: radius * 0.043, ceiling: s.phone ? ink.top - 56 : Math.max(60, ink.top - 170) };
  })();
  const feet: Point[] = stands(tops, ink, size.radius);
  const swing = new Swing();
  const wire = { x: new Float32Array(JOINTS), y: new Float32Array(JOINTS), radius: size.radius, thick: size.thick, twist: 0 };
  const points = new Float32Array(coilMesh().points.length);
  let [hind, front] = [0, 1];
  let way: { to: number; since: number; fast: number } | null = null;
  let queue: { to: number; fast: number }[] = [];
  /** Which end of the wire is behind now: it turns over with every step. */
  let turned = false;
  let glints: Glint[] = [];
  const loop = { on: 0, far: 0 };
  let [night, glint, stale, grabbed, lastStroke] = [0, -1, true, -1, -9];
  /** Pulled out it stops before the toys: the farther, the harder. */
  const end = Math.max(ink.left + ink.width + size.radius, still.left + 0.22 * still.width);
  const held = (x: number) => (x < end - 70 ? x : end - 70 * Math.exp(-(x - end + 70) / 70));

  const shape = () => {
    const step = way && stepping(feet[hind], feet[front], feet[way.to], clamp(((now() - way.since) / STEP) * way.fast, 0, 1));
    const p = step ? step.pose : resting(feet[hind], feet[front]);
    const back = turned !== (step?.back ?? false);
    const small = 1 - 0.14 * loop.on;
    for (let i = 0; i < JOINTS; i++) {
      const u = i / (JOINTS - 1);
      const v = back ? 1 - u : u;
      const at = place(p, v, size);
      if (loop.on > 0) {
        const r = round(ink, feet[hind].x, loop.far * v * 0.985, size.radius);
        at.x += (r.x - at.x) * loop.on;
        at.y += (r.y - at.y) * loop.on;
      }
      // What is piled on a foot hardly swings.
      const loose = loop.on > 0.5 ? 0.6 : 0.16 + 0.84 * clamp(Math.min(v - p.a, 1 - p.b - v) * 9, 0, 1);
      wire.x[i] = held(at.x + swing.x[i] * loose);
      wire.y[i] = Math.max(4, at.y + swing.y[i] * loose);
    }
    wire.radius = size.radius * small;
    wire.thick = size.thick * (1 + 1.1 * loop.on);
  };
  const nearest = (x: number, y: number) => {
    let best = { i: 0, d: Infinity };
    for (let i = 0; i < JOINTS; i++) {
      const d = Math.hypot(wire.x[i] - x, wire.y[i] - y);
      if (d < best.d) best = { i, d };
    }
    return best;
  };
  const shine = (n: number, long: number, tint = 0) => {
    for (let i = 0; i < n; i++) glints.push({ u: rng(), from: now() + rng() * long, long: between(rng, 0.25, 0.6), size: between(rng, 6, 15) * clamp(size.radius / 26, 0.6, 1.3), tint });
  };
  /** The next foot in a direction; at an end it turns round. */
  const next = (from: number, to: number, dir: number) => {
    const n = to + dir;
    if (n >= 0 && n < feet.length && n !== from) return n;
    return from === to + 1 ? to - 1 : to + 1;
  };
  const start = () => {
    const q = queue.shift();
    if (q === undefined || way) return;
    way = { to: q.to, since: now(), fast: q.fast };
  };
  const walk = (dir: number, n: number, fast: number) => {
    if (loop.on > 0) return;
    let [a, b] = way ? [front, way.to] : [hind, front];
    for (const q of queue) [a, b] = [b, q.to];
    // Going the other way it must first be on its front foot.
    for (let i = 0; i < n && queue.length < 3; i++) {
      let to = b + dir;
      if (to < 0 || to >= feet.length) to = b - dir;
      if (to === a && Math.abs(b - a) !== 1) to = next(a, b, dir);
      queue.push({ to, fast });
      [a, b] = [b, to];
    }
    start();
  };
  shape();

  return {
    stroke: ({ from, to, speed }) => {
      const near = nearest(to.x, to.y);
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      if (now() - lastStroke > 0.22) grabbed = near.d < size.radius * 2.6 ? near.i : -1;
      lastStroke = now();
      if (grabbed >= 0) {
        swing.held = grabbed;
        swing.pull(grabbed / (JOINTS - 1), 0.2, clamp(dx, -90, 90), clamp(dy, -90, 90));
      } else {
        const k = Math.exp(-((near.d / 260) ** 2));
        swing.push(near.i / (JOINTS - 1), 0.3, clamp(dx * 9, -420, 420) * k * clamp(speed / 500, 0.4, 1.4), clamp(dy * 7, -300, 300) * k);
      }
      stale = true;
    },
    click: (go, x, y) => {
      const mid = (feet[hind].x + feet[front].x) / 2;
      const near = nearest(x, y);
      if (go < 3) {
        swing.push(near.i / (JOINTS - 1), 0.22, (mid - x) * 0.6, 620 * (size.radius / 26));
        shine(4 + go * 3, 0.3);
        walk(x > mid ? 1 : -1, go === 1 ? 1 : 3, go === 1 ? 1 : 1.3);
        return;
      }
      // Out to its whole length, once round the title, a long ringing, and home.
      queue = [];
      if (loop.on > 0) return;
      const spin = wire.twist;
      time.over(0.95, (t) => {
        loop.on = clamp(t / 0.3, 0, 1) ** 2 * (3 - 2 * clamp(t / 0.3, 0, 1));
        loop.far = 1 - (1 - t) ** 2.6;
        wire.twist = spin + 9 * loop.far;
      });
      time.over(0.7, (t) => (night = t), 0.15);
      time.over(1.5, (t) => (glint = t < 1 ? t * 1.2 - 0.1 : -1), 0.75);
      time.over(1.3, (t) => (glint = t < 1 ? 1.1 - t * 1.2 : -1), 2.3);
      for (let i = 0; i < 7; i++) time.after(0.9 + i * 0.27, () => (swing.push(rng(), 0.05, between(rng, -1, 1) * 260, between(rng, -1, 1) * 260), shine(9, 0.4, rng() < 0.4 ? 1 : 0)));
      time.over(1.05, (t) => {
        const e = t * t * (3 - 2 * t);
        loop.far = 1 - e * 0.9;
        loop.on = 1 - clamp((t - 0.42) / 0.58, 0, 1) ** 2;
        if (t === 1) loop.on = loop.far = 0;
        wire.twist = spin + 9 * (1 - e);
      }, 3.5);
      time.over(0.9, (t) => (night = 1 - t), 3.7);
      time.after(4.5, () => (swing.push(0.5, 0.3, 0, 420 * (size.radius / 26)), shine(8, 0.3)));
    },
    alone: () => walk(front > hind ? 1 : -1, 2, 1),
    step: (dt) => {
      if (swing.held >= 0 && now() - lastStroke > 0.16) {
        swing.held = grabbed = -1;
        shine(6, 0.3);
      }
      if (way && ((now() - way.since) / STEP) * way.fast >= 1) {
        [hind, front, turned] = [front, way.to, !turned];
        way = null;
        // It lands: a shake runs up through it.
        swing.push(turned ? 0.1 : 0.9, 0.16, 0, 240 * (size.radius / 26));
        swing.push(0.5, 0.2, (feet[front].x > feet[hind].x ? 1 : -1) * 90, 120);
        shine(3, 0.2);
        start();
      }
      const swings = swing.step(dt);
      glints = glints.filter((g) => now() < g.from + g.long);
      stale = true;
      return swings || way !== null || glints.length > 0;
    },
    points: () => {
      if (!stale) return null;
      stale = false;
      shape();
      fillCoil(points, wire);
      return points;
    },
    values: () => ({
      uLand: s.phone ? [still.top + still.height * 0.74, still.top + still.height * 0.97] : [Math.max(ink.left + ink.width - 10, still.left + 20), Math.max(ink.left + ink.width + 90, still.left + 215)],
      uNight: night, uGlint: glint,
    }),
    bones: () => {
      const still_ = pose(1, 0, 0, 0, [0, 0, 0]);
      return Array.from({ length: 6 }, () => still_).flat();
    },
    shade: () => ({ left: ink.left - 60, top: Math.min(size.ceiling, ink.top) - 60, width: ink.width + 150, height: ink.top + ink.height - Math.min(size.ceiling, ink.top) + 150 }),
    bits: (out) => {
      let n = 0;
      for (const g of glints) {
        const t = (now() - g.from) / g.long;
        if (t <= 0 || t >= 1 || n > 200) continue;
        const i = Math.round(g.u * (JOINTS - 1));
        const a = g.u * TURNS * 7;
        out.set([wire.x[i] + Math.cos(a) * wire.radius * 0.8, wire.y[i] + Math.sin(a) * wire.radius * 0.6, wire.radius, g.size, 0, 0, 0.3, 0, g.tint, Math.sin(t * Math.PI)], n++ * BIT);
      }
      return n;
    },
    middle: () => ({ x: wire.x[JOINTS >> 1], y: wire.y[JOINTS >> 1] }),
  };
}

export const STAIR_SPRING: MeshSpec = {
  id: "stair-spring", picture: "tPK1kSevALeVGPfDFv1pwyHnoJ9",
  people: [[0.24, 0.98], [0.255, 0.7], [0.29, 0.5], [0.31, 0.33], [0.36, 0.2], [0.42, 0.24], [0.44, 0.17], [0.55, 0.17], [0.6, 0.22], [0.75, 0.28], [0.9, 0.33], [1, 0.37], [1, 0.98]],
  room: ROOM, skin: SKIN, bit: BIT_GLSL, uniforms: UNIFORMS, sun: [-0.42, -0.58, 0.7], alone: [0.4, 22, 34],
  mesh: coilMesh, play,
};
