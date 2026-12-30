/** The back edge of the letters: looking out from behind them, climbing over, going down head first. Pure. */
import type { Floor } from "./ground";
import { HUNCH } from "./posture";
import { CH, type Move, type Rig } from "./rig";
import { FEET, Score, standOf, type FootNo, type Stand } from "./score";
import type { V3 } from "./vec";

/** Turn to us, a little to one side. */
const face = (side: 1 | -1): number => -Math.PI / 2 + side * 0.42;
/** Near `x`, where both paws find an edge to hold, one as high as the other. */
export function sill(f: Floor, u: number, x: number): number {
  let [best, cost] = [x, Infinity];
  for (let d = 0; d <= 22; d += 0.5)
    for (const at of [x + d * u, x - d * u]) {
      if (at < f.left + 7 * u || at > f.right - 7 * u) continue;
      const [l, r] = [-7, 7].map((w) => f.hold(at + w * u));
      const aside = Math.max(Math.abs(l[0] - at + 7 * u), Math.abs(r[0] - at - 7 * u)) / u;
      const c = d * 0.2 + aside * aside + Math.abs(l[1] - r[1]) / u;
      if (c < cost - 1e-6) [best, cost] = [at, c];
    }
  return best;
}
/** Hanging behind the letters at `x`, not to be seen. */
export function putBehind(r: Rig, f: Floor, x: number, side: 1 | -1 = 1): void {
  const { u, v } = r;
  const top = f.hold(x)[1];
  const yaw = face(side);
  v.fill(0);
  r.d.fill(0);
  r.move = null;
  v[CH.px] = v[CH.cx] = x;
  v[CH.pz] = f.back - 17 * u;
  v[CH.cz] = f.back - 12 * u;
  v[CH.py] = top - 78 * u;
  v[CH.cy] = top - 54 * u;
  v[CH.yp] = v[CH.yc] = v[CH.yh] = yaw;
  v[CH.cp] = 1;
  v[CH.np] = 0.6;
  for (const i of FEET) {
    const m = i % 2 ? -1 : 1;
    const foot = r.feet[i];
    foot.at = [x + m * 6 * u, top - (i < 2 ? 92 : 58) * u, f.back - 1.5 * u];
    foot.yaw = yaw;
    foot.lean = Math.PI / 2;
    foot.tip = 0;
    foot.up = false;
    foot.bears = 1;
  }
}
/** Up at the edge: `high` = how much of it shows (0 = ears and eyes, 1 = head, shoulders and both paws). */
export function peek(r: Rig, f: Floor, x: number, high: number, side: 1 | -1, dur = 0.24, look = 0, nod = 0): Move {
  const { u } = r;
  const m = new Score(r, f);
  const hx = sill(f, u, x);
  const top = f.hold(hx)[1];
  const yaw = face(side);
  const y = top + (-11 + 7.5 * high) * u;
  m.key("cx", dur, hx).key("cy", dur * 0.8, y + 1.2 * u).key("cy", dur + 0.12, y).key("cz", dur, f.back - 9.6 * u);
  m.key("px", dur, hx - side * 2 * u).key("py", dur + 0.04, y - 23 * u).key("pz", dur, f.back - 17 * u);
  m.key("yp", dur, yaw).key("yc", dur, yaw).key("yh", dur * 0.9, yaw + look).key("cp", dur, 1).key("np", dur, 0.5 + nod * 0.4).key("hp", dur, -0.1 + nod).key("tilt", dur, 0).key("ears", dur, 0).key("lift", dur, 0);
  m.paws(dur * 0.3, 0, 0).key("wash", 0.05, 0);
  for (const i of FEET) {
    const s = i % 2 ? -1 : 1;
    // Side +1 is its left: that lies to our right when it looks at us.
    if (i < 2) m.step(i, 0.02 + 0.05 * (i % 2), dur * 0.8, { at: [hx + s * 6 * u, y - 35 * u, f.back - 1.5 * u], yaw, lean: Math.PI / 2 }, 0);
    else {
      const want: V3 = [f.hold(hx + s * 7 * u)[0], 0, f.back + 3.7 * u];
      want[1] = f.hold(want[0])[1];
      const now = r.feet[i];
      if (!now.up && Math.abs(now.at[1] - want[1]) < 1 && Math.abs(now.at[0] - want[0]) < 4 * u && now.at[2] < f.back + 6 * u) continue;
      m.step(i, dur * (0.25 + 0.12 * (i - 2)), dur * (0.85 + 0.12 * (i - 2)), { at: want, yaw }, 5, 0.4);
    }
  }
  return m.done("peek", dur + 0.13);
}
/** Down again, out of sight. */
export function duck(r: Rig, f: Floor, dur = 0.16): Move {
  const { u, v } = r;
  const m = new Score(r, f);
  const x = v[CH.cx];
  const top = f.hold(x)[1];
  m.key("cy", dur, top - 54 * u, -300 * u).key("py", dur, top - 78 * u, -300 * u).key("cy", dur * 2, top - 100 * u).key("py", dur * 2, top - 124 * u).key("cz", dur, f.back - 12 * u).key("pz", dur, f.back - 17 * u).key("ears", dur * 0.4, 0.8);
  for (const i of FEET) m.swing({ foot: i, t0: 0, t1: dur * 2, to: [r.feet[i].at[0], top - (i < 2 ? 138 : 104) * u, f.back - 1.5 * u], yaw: r.feet[i].yaw, lean: Math.PI / 2, high: 0, air: true });
  return m.done("duck", dur * 2);
}
/** Over the edge and round, onto the letters. */
export function climbOut(r: Rig, f: Floor, way: 1 | -1): Move {
  const { u, v } = r;
  const m = new Score(r, f);
  const yaw = way > 0 ? -0.16 : -Math.PI + 0.16;
  const [x, top] = f.hold(v[CH.cx]);
  const T = 0.36;
  const goal: Stand = { x: x + way * 3 * u, z: f.mid, yaw };
  m.key("cy", T * 0.1, v[CH.cy] - 1 * u).key("cy", T * 0.55, top + 18.5 * u).key("cz", T * 0.16, f.back - 9 * u).key("cz", T * 0.55, f.back + 11 * u);
  m.key("cx", T * 0.5, x + way * 5 * u);
  m.key("py", T * 0.14, v[CH.py] - 1 * u).key("py", T * 0.64, top + 21 * u).key("pz", T * 0.3, f.back - 13 * u).key("pz", T * 0.75, f.back + 7 * u).key("px", T * 0.45, x - way * 3 * u);
  m.key("yh", T * 0.6, yaw).key("yc", T * 0.35, v[CH.yc] + (yaw - v[CH.yc]) * 0.3).key("yp", T * 0.45, v[CH.yp] + (yaw - v[CH.yp]) * 0.25);
  m.key("cp", T * 0.45, 0.5).key("np", T * 0.45, 0.35).key("hp", T * 0.45, -0.1).key("lift", T * 0.7, 0.8);
  m.body(T, goal, { ...HUNCH, hips: [HUNCH.hips[0], HUNCH.hips[1] - 2], chest: [HUNCH.chest[0], HUNCH.chest[1] - 2] }).body(T + 0.11, goal, HUNCH);
  const first = way > 0 ? 0 : 1;
  for (const k of [0, 1] as const) {
    const s = (k ? 1 - first : first) as 0 | 1;
    // The paws are first over the edge, then it pulls its hind legs up after them.
    m.step((2 + s) as FootNo, T * (0.01 + 0.03 * k), T * (0.5 + 0.16 * k), m.hold((2 + s) as FootNo, goal, 18), 5);
    m.step(s as FootNo, T * (0.24 + 0.12 * k), T * (0.8 + 0.14 * k), m.hold(s as FootNo, goal, 0), 6);
  }
  return m.done("climb", T + 0.12);
}
/** Away from us over the edge, nose first; hips and tail go last. */
export function dive(r: Rig, f: Floor, quick = 1): Move {
  const { u, v } = r;
  const m = new Score(r, f);
  const s = standOf(r);
  const way = Math.cos(v[CH.yp]) >= 0 ? 1 : -1;
  const yaw = way > 0 ? 1.0 : -Math.PI - 1.0;
  const T = 0.62 / quick;
  const top = f.hold(s.x)[1];
  const at = (k: number) => T * k;
  const [cx, cz] = [s.x + way * 9 * u, f.back];
  // Head round and over, then the shoulders.
  m.key("yh", at(0.16), yaw).key("yc", at(0.28), yaw).key("yp", at(0.2), v[CH.yp] + (yaw - v[CH.yp]) * 0.25).key("yp", at(0.5), yaw);
  m.key("cx", at(0.28), cx).key("cz", at(0.26), cz + 5 * u).key("cz", at(0.45), cz - 9 * u).key("cy", at(0.24), top + 15 * u).key("cy", at(0.44), top + 3 * u, -160 * u * quick).key("cy", at(0.75), top - 34 * u).key("cy", at(1), top - 82 * u, -170 * u * quick);
  m.key("px", at(0.4), s.x - way * 1 * u).key("pz", at(0.4), cz + 9 * u).key("pz", at(0.6), cz - 6 * u).key("py", at(0.3), top + 15.5 * u).key("py", at(0.47), top + 13 * u).key("py", at(0.64), top - 5 * u, -170 * u * quick).key("py", at(1), top - 58 * u, -170 * u * quick);
  // On down, till the end of its tail has slid over the edge too.
  m.key("cy", at(1.7), top - 170 * u).key("py", at(1.7), top - 145 * u).key("pz", at(0.85), cz - 17 * u).key("cz", at(0.85), cz - 15 * u);
  m.key("cp", at(0.24), -0.25).key("cp", at(0.46), -1.1).key("np", at(0.2), -0.35).key("np", at(0.4), -1.1).key("hp", at(0.18), -0.45).key("hp", at(0.36), -1.05).key("tilt", at(0.2), 0).key("ears", at(0.3), 0.5).key("lift", at(0.4), 0.7);
  m.paws(at(0.05), 0, 0).key("wash", 0.03, 0);
  const first = way > 0 ? 1 : 0;
  for (const k of [0, 1] as const) {
    const side = (k ? 1 - first : first) as 0 | 1;
    const off = (side ? -1 : 1) * 5 * u;
    const edge = f.hold(cx + way * off * 0.6);
    m.step((2 + side) as FootNo, at(0.05 + 0.05 * k), at(0.2 + 0.05 * k), { at: [edge[0], edge[1], f.back + 3 * u], yaw }, 3);
    m.step((2 + side) as FootNo, at(0.3 + 0.05 * k), at(0.44 + 0.05 * k), { at: [edge[0], top - 17 * u, f.back - 1.5 * u], yaw, lean: -Math.PI / 2 }, 0);
    const rim = f.hold(s.x + way * 4 * u + off * 0.8);
    m.step(side as FootNo, at(0.26 + 0.07 * k), at(0.46 + 0.05 * k), { at: [rim[0], rim[1], f.back + 4 * u], yaw }, 3);
    m.step(side as FootNo, at(0.52 + 0.04 * k), at(0.7 + 0.04 * k), { at: [rim[0], top - 40 * u, f.back - 1.5 * u], yaw, lean: -Math.PI / 2 }, 2);
  }
  // Nothing holds it any more.
  for (const i of FEET) m.swing({ foot: i, t0: at(i < 2 ? 0.76 : 0.62), t1: at(1.7), to: [s.x + way * 8 * u, top - (i < 2 ? 150 : 185) * u, f.back - 2 * u], yaw, lean: -Math.PI / 2, high: 0, air: true });
  return m.done("dive", at(1.7));
}
