/**
 * Every single thing the mouse can do, written from how it stands right now. Times are those of filmed wild mice: a move
 * takes a tenth or two of a second, and between two moves it holds still. Pure.
 */
import { clamp } from "../kit";
import type { Floor } from "./ground";
import { CROUCH, EAT, FREEZE, HUNCH, mixed, NOSE_DOWN, SIT, type Posture } from "./posture";
import type { FootNo, Aim, Stand } from "./score";
import { from, Score, standOf } from "./score";
import { CH, type Move, type Rig } from "./rig";

/** To a posture on the spot; feet that hang or stand badly are put down. */
export function settle(r: Rig, f: Floor, p: Posture, dur: number, aim: Aim = {}): Move {
  const s = standOf(r);
  const m = new Score(r, f).body(dur, s, p, aim);
  if (p.front !== null) m.paws(dur * 0.55, 0, 0).key("wash", dur * 0.3, 0).feet(0, Math.min(dur * 0.75, 0.16), s, p);
  else m.feet(0, 0.12, s, p);
  return m.done("settle", dur + 0.02);
}
/** Stops whatever it did and does not stir: head up, everything low. */
export const freeze = (r: Rig, f: Floor, aim: Aim = {}): Move => ({ ...settle(r, f, FREEZE, 0.13, aim), name: "freeze" });

/** Only the head: a quick turn, then still. */
export function glance(r: Rig, f: Floor, look: number, nod = 0, tilt = 0, dur = 0.12): Move {
  const { v } = r;
  const m = new Score(r, f);
  const yaw = v[CH.yc] + look;
  return m.key("yh", dur, yaw).key("hp", dur, v[CH.cp] * 0.35 - 0.12 + nod).key("tilt", dur * 1.2, tilt).done("glance", dur * 1.25);
}

/**
 * One bound of the run: both hind feet push off together, the back stretches, the front feet take the ground, the back folds
 * and the hind feet swing past them. It ends with all four down, so it can stop after any of them.
 */
export function bound(r: Rig, f: Floor, way: 1 | -1, long: number, o: { first?: boolean; last?: boolean; end?: Posture } = {}): Move {
  const { u } = r;
  const s = standOf(r);
  const m = new Score(r, f);
  // Wind-up: down on the hind legs for a moment.
  const wind = o.first ? 0.085 : 0;
  const T = o.last ? 0.2 : 0.175;
  const at = (k: number) => wind + T * k;
  const yaw = way > 0 ? -0.1 : -Math.PI + 0.1;
  const plan = (x: number): Stand => ({ x, z: f.mid, yaw });
  const front = ([2, 3] as const).map((i) => m.hold(i, plan(s.x + way * (long * 0.86 + (i === 2 ? 2.5 : -2.5)) * u), 0, way));
  const fx = (front[0].at[0] + front[1].at[0]) / 2;
  const hind = ([0, 1] as const).map((i) => m.hold(i, plan(fx + way * (o.last ? -17.5 : 9 + (i ? 1.5 : -1.5)) * u), 0, way, o.last ? 1 : 1.16));
  const hx = (hind[0].at[0] + hind[1].at[0]) / 2;
  const y0 = (x: number) => f.body(x);
  const speed = ((hx - s.x) / T) * (o.first ? 0.92 : 1);
  const along = (x: number, k: number) => x + way * k * u;
  if (o.first) {
    m.key("px", wind, along(s.x, -13.5), way * 90 * u).key("py", wind, y0(s.x) + 12.6 * u, 0);
    m.key("cx", wind, along(s.x, 4.5), way * 120 * u).key("cy", wind, y0(s.x) + 14.5 * u, 40 * u);
  }
  // Hips: over the hind feet, past them at the push, high while they swing.
  m.key("px", at(0.42), along(s.x, 18), speed).key("py", at(0.4), y0(along(s.x, 16)) + 17 * u, 40 * u).key("py", at(0.72), y0(along(fx, -22)) + 21 * u, 0);
  m.key("cx", at(0.42), along(s.x, 44), speed).key("cx", at(0.56), along(fx, -11.5), speed * 0.98);
  m.key("cy", at(0.3), y0(along(s.x, 34)) + 19.5 * u).key("cy", at(0.56), y0(along(fx, -11)) + 16.4 * u, -45 * u).key("cy", at(0.78), y0(fx) + 13.6 * u, 0);
  if (o.last) {
    m.key("px", at(1), along(hx, -13), way * 60 * u).key("py", at(1), y0(along(hx, -13)) + 15 * u, -20 * u);
    m.key("cx", at(1), along(hx, 11), way * 30 * u).key("cy", at(1), y0(along(hx, 11)) + 15.5 * u, 10 * u);
  } else {
    m.key("px", at(1), along(hx, -13), speed).key("py", at(1), y0(along(hx, -13)) + 14.6 * u, -30 * u);
    m.key("cx", at(1), along(hx, 5), speed * 0.98).key("cy", at(1), y0(along(hx, 5)) + 16.5 * u, 30 * u);
  }
  m.key("pz", at(0.6), front[0].at[2] / 2 + front[1].at[2] / 2).key("cz", at(0.5), f.mid);
  m.key("yp", at(0.8), yaw).key("yc", at(0.5), yaw).key("yh", at(0.4), yaw);
  // The head stays level while the body rocks under it.
  m.key("cp", at(0.25), 0.2).key("cp", at(0.62), -0.12).key("cp", at(1), 0.08).key("np", at(0.25), 0.24).key("np", at(0.65), 0.16).key("np", at(1), 0.26);
  m.key("hp", at(0.3), -0.04).key("hp", at(0.7), 0.02).key("hp", at(1), -0.05).key("tilt", at(0.4), 0).key("ears", at(0.3), 0.75).key("ears", at(1), o.last ? 0.1 : 0.7).key("lift", at(0.4), 0.75).key("lift", at(1), 0.55);
  m.paws(at(0.1), 0, 0).key("wash", at(0.1), 0);
  // It leaves in the order it can: a held-up paw goes straight to its foothold.
  front.forEach((to, k) => m.step((2 + k) as FootNo, o.first ? wind * (0.5 + k * 0.25) : k * 0.004, at(0.52 + (1 - k) * 0.05), to, 7, 1));
  // They leave the ground again before the hind ones are down.
  if (!o.last) front.forEach((to, k) => m.swing({ foot: (2 + k) as FootNo, t0: at(0.74 + k * 0.04), t1: at(1), to: [to.at[0] + way * 9 * u, to.at[1] + 4.5 * u, to.at[2]], yaw, high: 0.5 * u, flex: 0.9, air: true }));
  hind.forEach((to, k) => m.step(k as FootNo, at(0.43 + k * 0.02), at(0.95 + k * 0.03), to, 7.5, 0.9));
  return m.done("bound", at(1));
}
/** After the last bound the body sinks into its feet and comes up again. */
export function arrive(r: Rig, f: Floor, p: Posture = FREEZE, aim: Aim = {}): Move {
  const s = standOf(r);
  const m = new Score(r, f);
  const low: Posture = { ...p, hips: [p.hips[0] + 1.4, p.hips[1] - 1.6], chest: [p.chest[0] + 1.8, p.chest[1] - 1.8] };
  return m.body(0.075, s, low, aim).body(0.2, s, p, aim).feet(0.02, 0.12, s, p).done("arrive", 0.22);
}

/** Smooth start and stop with an even middle. */
const glide = (k: number, soft = 0.22): number => {
  const x = clamp(k, 0, 1);
  const top = 1 / (1 - soft);
  if (x < soft) return (top * x * x) / (2 * soft);
  if (x > 1 - soft) return 1 - (top * (1 - x) * (1 - x)) / (2 * soft);
  return top * (x - soft / 2);
};
const ORDER = [0, 2, 1, 3] as const;
/** On foot, one after the other: hind, front, hind, front. `to` = where the hind feet end. */
export function walk(r: Rig, f: Floor, goal: number, p: Posture, pace: number, end: Posture = p, aim: Aim = {}): Move {
  const { u } = r;
  const s = standOf(r);
  const m = new Score(r, f);
  const way = Math.sign(goal - s.x) || 1;
  const yaw = way > 0 ? -0.12 : -Math.PI + 0.12;
  const to = m.seat({ x: goal, z: f.mid, yaw }).x;
  const far = Math.abs(to - s.x) / u;
  const cycle = 0.36;
  const dur = Math.max(cycle * 1.1, far / pace + 0.12);
  // A stride is no longer than its legs allow.
  const rounds = Math.max(1, Math.ceil(far / 25), Math.round((dur - 0.06) / cycle - 0.25));
  const beat = (dur - 0.04) / (rounds * 4 + 0.6);
  const front = p.front ?? 20;
  const place = (t: number) => s.x + (to - s.x) * glide(t / dur);
  // Its paws stop at the edge of a gap; they do not feel for the next letter.
  const [from, till] = f.islands[f.islandAt(to)];
  const end0 = way > 0 ? till : from;
  const [ex, ey] = f.hold(end0, -way);
  for (let n = 0; n < rounds * 4; n++) {
    const i = ORDER[n % 4];
    const t0 = 0.02 + n * beat;
    const t1 = t0 + beat * 1.45;
    const over = n >= rounds * 4 - 4;
    // It is set down where the body will be over it half a stand later.
    const x = over ? to : place(Math.min(dur, t1 + beat * 1.28));
    const hold = m.hold(i, { x, z: f.mid, yaw }, i < 2 ? 0 : over ? (end.front ?? front) : front);
    if ((hold.at[0] - end0) * way > 1) hold.at = [ex, ey, hold.at[2]];
    m.step(i, t0, t1, hold, i < 2 ? 2.4 : 3, 0.55);
  }
  const steps = Math.max(3, Math.round(dur / 0.09));
  for (let k = 1; k <= steps; k++) {
    const t = (k / steps) * dur;
    const settleIn = clamp((k / steps - 0.72) / 0.28, 0, 1);
    const q = mixed(p, end, settleIn);
    const bx = place(t);
    const px = bx + way * q.hips[0] * u;
    const cx = bx + way * q.chest[0] * u;
    const slope = k === steps ? 0 : undefined;
    // Weight goes from one side to the other.
    const roll = Math.sin((t / (beat * 4)) * Math.PI * 2) * (1 - settleIn);
    m.key("px", t, px, slope).key("cx", t, cx, slope).key("py", t, f.body(px) + (q.hips[1] + 0.35 * roll) * u).key("cy", t, f.body(cx) + (q.chest[1] - 0.3 * roll) * u);
    m.key("pz", t, f.mid + roll * 1.1 * u).key("cz", t, f.mid - roll * 0.9 * u);
  }
  const t = Math.min(0.2, dur * 0.4);
  m.key("yp", t, yaw).key("yc", t, yaw).key("yh", t * 0.7, yaw + (aim.look ?? 0) * 0.3).key("yh", dur, yaw + (aim.look ?? 0));
  m.key("cp", t, p.cp).key("cp", dur, end.cp).key("np", t, p.np).key("np", dur, end.np).key("hp", t, p.hp).key("hp", dur, end.hp + (aim.nod ?? 0)).key("tilt", t, 0);
  m.key("ears", t, p.ears).key("ears", dur, end.ears).key("lift", t, 0.25).key("lift", dur, end.lift).paws(t * 0.5, 0, 0).key("wash", t * 0.5, 0);
  return m.done("walk", dur + 0.02);
}

/** Head first, then the shoulders over the front feet, then the hips are drawn round. `yaw`: 0 = right, -PI/2 = looks at us, -PI = left. */
export function turnTo(r: Rig, f: Floor, yaw: number, quick = 1, end: Posture = HUNCH): Move {
  const { u, v } = r;
  const s = standOf(r);
  const m = new Score(r, f);
  const by = yaw - v[CH.yp];
  const big = clamp(Math.abs(by) / Math.PI, 0.15, 1);
  const T = (0.17 + 0.17 * big) / quick;
  // It turns about a point under its chest, pulled together to the length of its hind feet.
  const [px, pz] = from(s, 7, 0, u);
  const about = (a: number): Stand => ({ x: px - Math.cos(a) * 7 * u, z: f.middle(pz + Math.sin(a) * 7 * u), yaw: a });
  const tight: Posture = { ...HUNCH, hips: [-10, 16], chest: [6.5, 19.5], front: 15 };
  const goal = m.seat({ x: clamp(about(yaw).x, f.left + (Math.cos(yaw) > 0 ? 8 : 24) * u, f.right - (Math.cos(yaw) > 0 ? 24 : 8) * u), z: f.mid, yaw });
  const parts = big > 0.45 ? 2 : 1;
  const mid = v[CH.yp] + by * 0.55;
  const half = about(mid);
  // Chest leads the hips by a good part of a radian.
  const lead = clamp(by * 0.4, -0.8, 0.8);
  const spot = (t: number, st: Stand, p: Posture, hipYaw: number, chestYaw: number) => {
    const [hx, hz] = from({ ...st, yaw: hipYaw }, p.hips[0], 0, u);
    const [cx, cz] = from({ ...st, yaw: chestYaw }, p.chest[0], 0, u);
    m.key("px", t, hx).key("pz", t, hz).key("py", t, f.body(hx) + p.hips[1] * u);
    m.key("cx", t, cx).key("cz", t, cz).key("cy", t, f.body(cx) + p.chest[1] * u);
  };
  if (parts === 2) spot(T * 0.5, half, tight, mid - lead * 0.35, mid + lead * 0.5);
  spot(T, goal, end, yaw, yaw);
  m.key("yh", T * 0.22, v[CH.yh] + (yaw - v[CH.yh]) * 0.55).key("yh", T * 0.62, yaw).key("yc", T * 0.45, v[CH.yc] + (yaw - v[CH.yc]) * 0.6).key("yc", T * 0.85, yaw);
  m.key("yp", T * 0.2, v[CH.yp] + by * 0.05).key("yp", T * 0.62, v[CH.yp] + by * 0.62).key("yp", T, yaw);
  m.key("hp", T * 0.3, -0.3).key("hp", T, end.hp).key("np", T * 0.3, 0.1).key("np", T, end.np).key("cp", T, end.cp).key("tilt", T * 0.4, 0).key("ears", T * 0.3, 0.3).key("ears", T, end.ears).key("lift", T * 0.4, 0.4).key("lift", T, end.lift);
  m.paws(T * 0.15, 0, 0).key("wash", T * 0.1, 0);
  const inner = by < 0 ? 0 : 1;
  for (const k of [0, 1] as const) {
    const fr = (2 + (k ? 1 - inner : inner)) as FootNo;
    const hi = (k ? 1 - inner : inner) as FootNo;
    if (parts === 2) {
      m.step(fr, T * (0.04 + 0.05 * k), T * (0.32 + 0.05 * k), m.hold(fr, half, tight.front ?? 15), 3.5);
      m.step(hi, T * (0.4 + 0.06 * k), T * (0.8 + 0.08 * k), m.hold(hi, goal, 0), 3.6);
      m.step(fr, T * (0.5 + 0.06 * k), T * (0.84 + 0.08 * k), m.hold(fr, goal, end.front ?? 17), 3.5);
    } else {
      m.step(fr, T * (0.06 + 0.12 * k), T * (0.5 + 0.12 * k), m.hold(fr, goal, end.front ?? 17), 2.6);
      m.step(hi, T * (0.4 + 0.1 * k), T * (0.86 + 0.1 * k), m.hold(hi, goal, 0), 2.6);
    }
  }
  return m.done("turn", T + 0.01);
}

/** Up on its haunches. */
export function rise(r: Rig, f: Floor, p: Posture = SIT, dur = 0.2, aim: Aim = {}): Move {
  const s = standOf(r);
  const m = new Score(r, f);
  // The push comes from the front feet; it goes a little too far and settles back.
  const over: Posture = { ...p, chest: [p.chest[0] - 0.6, p.chest[1] + 1.6], cp: p.cp + 0.07 };
  m.body(dur * 0.24, s, { ...HUNCH, chest: [HUNCH.chest[0] + 0.8, HUNCH.chest[1] - 2.6] }).body(dur, s, over, aim).body(dur + 0.16, s, p, aim);
  m.key("left", dur * 0.3, 0).key("left", dur * 0.95, 1).key("right", dur * 0.42, 0).key("right", dur * 1.08, 1).key("grip", dur, 0).key("wash", 0.05, 0).feet(0, 0.1, s, { ...p, front: null });
  return m.done("rise", dur + 0.17);
}
/** Paws to the face and down over it, again and again. */
export function wash(r: Rig, f: Floor, dur: number, aim: Aim = {}): Move {
  const s = standOf(r);
  const p: Posture = { ...EAT, chest: [2.6, 28.8], hp: -0.5 };
  const m = new Score(r, f).body(0.14, s, p, aim).body(dur, s, { ...p, chest: [2.9, 28.2] }, aim).paws(0.12, 1, 1);
  return m.key("wash", 0.16, 1).key("wash", dur - 0.12, 1).key("wash", dur, 0).done("wash", dur);
}
/** Down with the nose to the floor just ahead, where something smells. */
export const sniffDown = (r: Rig, f: Floor, look = 0): Move => settle(r, f, NOSE_DOWN, 0.16, { look });

/** Over a gap: it goes down on its hind legs, throws itself and is caught by its front feet. `to` = where the hind feet end. */
export function jump(r: Rig, f: Floor, to: number, wind = 0.15): Move {
  const { u } = r;
  const s = standOf(r);
  const m = new Score(r, f);
  const way = to > s.x ? 1 : -1;
  const yaw = way > 0 ? -0.1 : -Math.PI + 0.1;
  const far = Math.abs(to - s.x) / u;
  const air = 0.13 + far * 0.0019;
  const high = 10 + far * 0.1;
  const off = wind + 0.085;
  const down = off + air;
  const T = down + 0.13;
  const goal: Stand = { x: to, z: f.mid, yaw };
  const hind = ([0, 1] as const).map((i) => m.hold(i, goal, 0, way));
  const hx = (hind[0].at[0] + hind[1].at[0]) / 2;
  const front = ([2, 3] as const).map((i) => {
    const ahead = m.hold(i, goal, 19, way);
    // Too far for its arms: the nearer hold, back towards the body.
    return Math.abs(ahead.at[0] - hx) > 27 * u ? m.hold(i, goal, 19) : ahead;
  });
  const X = (x: number, k: number) => x + way * k * u;
  const v = (X(hx, -20) - X(s.x, 17)) / air;
  const [ya, yb] = [f.body(X(s.x, 10)), f.body(X(hx, 0))];
  m.body(wind * 0.7, s, CROUCH, { nod: 0.05 }).body(wind, s, { ...CROUCH, hips: [-13.4, 11.6], chest: [4, 14] }, { nod: 0.08 });
  // Off: the hind legs stretch out; then only its weight decides.
  m.key("px", off, X(s.x, 16), v).key("cx", off, X(s.x, 42.5), v).key("py", off, ya + 20 * u, 160 * u).key("cy", off, ya + 28 * u, 170 * u);
  const top = off + air * 0.5;
  m.key("py", top, Math.max(ya, yb) + (17 + high) * u, 0).key("cy", top - 0.015, Math.max(ya, yb) + (19 + high) * u, 0);
  m.key("cx", down, X(hx, 6.5), v * 0.9).key("cy", down, yb + 17 * u, -170 * u).key("px", down, X(hx, -20), v).key("py", down, yb + 24 * u, -90 * u);
  // It lands on its front feet, sinks, and the hind ones come in under it.
  m.key("cx", down + 0.07, X(hx, 11.5), way * 30 * u).key("cy", down + 0.06, yb + 11.4 * u, 0).key("px", T, X(hx, -11.5), way * 20 * u).key("py", T, yb + 13.6 * u, -10 * u);
  m.key("cx", T, X(hx, 11.5), 0).key("cy", T, yb + 15 * u, 20 * u).key("pz", off, f.mid).key("cz", off, f.mid);
  m.key("yp", off, yaw).key("yc", off, yaw).key("yh", off, yaw);
  m.key("cp", off, 0.42).key("cp", down, -0.3).key("cp", T, 0).key("np", off, 0.3).key("np", down, 0.05).key("np", T, 0.2).key("hp", off, 0.06).key("hp", down, -0.16).key("hp", T, -0.05);
  m.key("ears", off, 0.7).key("ears", T, 0.15).key("lift", off, 0.5).key("lift", top, 1).key("lift", T, 0.4).paws(0.1, 0, 0);
  front.forEach((p, k) => m.step((2 + k) as FootNo, wind * (0.82 + 0.1 * k), down + 0.012 * k, p, high + 7, 0.7));
  hind.forEach((p, k) => m.step(k as FootNo, off + 0.006 * k, T - 0.012 + 0.01 * k, p, high + 2, 1.2));
  return m.done("jump", T);
}
