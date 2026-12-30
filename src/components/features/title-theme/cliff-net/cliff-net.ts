/** Hacksaw Ridge: a thick wet net hangs down the cliff, somebody nobody sees climbs in it, and once a single rope comes down. */
import { BIT } from "../kit/mesh/mesh-stage";
import type { MeshPlay, MeshSpec, Tools } from "../kit/mesh/run-mesh";
import { clamp, smoothstep } from "../kit/geometry";
import { between } from "../kit/rng";
import type { SurfaceScene } from "../kit/surface";
import { Net, type Weave } from "./net";
import { drawLine, drawNet, ringsOf, Ropes, type Line } from "./ropes";
import { DROP, ROOM, SKIN, UNIFORMS } from "./shaders";

/** Feet of the title's three lines, shares of its height. */
const FEET = [0.229, 0.6, 0.994] as const;
/** The rungs a net always has, so that the mesh keeps its number of corners. */
const COLS = 10;
const ROWS = 14;
const ease = (t: number) => t * t * (3 - 2 * t);

export interface Seat extends Weave {
  /** Where the smoke begins and has swallowed the rock; where the still takes over. Down on a phone, else across. */
  land: readonly [number, number, number, number];
  /** The men stand close to the title. */
  narrow: boolean;
  /** Where the single rope comes down, and how thick it is. */
  line: { x: number; r: number };
}

export function seat(s: SurfaceScene): Seat {
  const { ink, still } = s;
  const right = ink.left + ink.width;
  const r = s.phone ? 3.8 : clamp(ink.width / 58, 6.2, 9);
  const rungs = FEET.map((f) => ink.top + ink.height * f + r * 1.2);
  const step = (rungs[2] - rungs[0]) / 2;
  // So many rungs above the title's three that it comes from beyond the edge; the rest below.
  const above = Math.max(1, Math.min(7, Math.ceil((rungs[0] + step * 0.4) / step)));
  const ys = Array.from({ length: ROWS }, (_, k) => (k < above ? rungs[0] - (above - k) * step : k < above + 3 ? rungs[k - above] : rungs[2] + (k - above - 2) * step));
  const men = still.left + still.width * 0.375;
  const narrow = !s.phone && men < right + 220;
  const edge = s.phone ? s.width + 14 : narrow ? Math.max(right + 18, men - 128) : Math.min(men - 128, right + 250);
  const wide = Math.max(step * 0.96, (edge + 30) / (COLS - 1));
  const xs = Array.from({ length: COLS }, (_, k) => edge - (COLS - 1 - k) * wide);
  const land: Seat["land"] = s.phone
    ? [still.top + still.height * 0.52, still.top + still.height * 0.9, still.top + still.height * 0.5, still.top + still.height * 0.86]
    : [right + (edge - right) * 0.12, edge + 24, narrow ? edge - 30 : edge - 20, Math.max(edge + 70, men - 6)];
  return { xs, ys, firm: [above, above + 1, above + 2], from: ink.left, to: right, r, land, narrow, line: { x: s.phone ? still.left + still.width * 0.24 : narrow ? edge - r * 6 : (edge + men) / 2 - 2, r: r * 1.12 } };
}

interface Drop {
  x: number;
  y: number;
  vy: number;
  size: number;
  long: number;
}

function play({ scene: s, time, rng }: Tools): MeshPlay {
  const at = seat(s);
  const net = new Net(at);
  const ropes = new Ropes(ringsOf(net.across, net.down));
  const step = net.mesh;
  const line: Line = { x: at.line.x, low: -400, sway: 0, weight: 0, turn: 0, r: at.line.r };
  const drops: Drop[] = [];
  let [busy, dawn, smoke, calm, swing, pushed] = [0, 0, 0, 9, 0, 0];
  let hangs = false;
  let climbing = 0;

  const wet = (x: number, y: number, n: number, wide = 10) => {
    for (let k = 0; k < n && drops.length < 150; k++) drops.push({ x: x + (rng() - 0.5) * wide, y: y + rng() * 10, vy: between(rng, 0, 90), size: between(rng, 2.2, 5.2) * (at.r / 8), long: between(rng, 1.7, 3) });
  };
  /** Water leaves the crossings near a place that has been pulled. */
  const shed = (x: number, y: number, n: number, far = step * 1.6) => {
    for (let j = 2; j < net.down; j += 2) for (let i = 0; i < net.across; i += 2) {
      const [a, b] = [net.place(i, j, 0), net.place(i, j, 1)];
      const d = Math.hypot(a - x, b - y);
      if (d < far) time.after((d / far) * 0.16 + rng() * 0.12, () => wet(net.place(i, j, 0), net.place(i, j, 1) + at.r * 2, Math.ceil(n * (1 - (d / far) * 0.7))));
    }
  };

  /** Hands and feet of somebody: each takes a rung in the middle of a mesh, the weight goes over, the last one lets go. */
  const climb = (col: number, seconds: number, heavy: number) => {
    climbing++;
    const c = clamp(col, 0, COLS - 3);
    const force = 27000 * heavy * (step / 95);
    const low = at.ys.findIndex((y) => y > s.height);
    const limbs = [0, 1, 2, 3].map((k) => ({ i: (c + (k % 2)) * 2 + 1, j: (low + (k < 2 ? 0 : 3) + (k % 2)) * 2, on: 0 }));
    const put = (limb: (typeof limbs)[number], f: number) => {
      if (limb.j <= 0 || limb.j >= net.down) return;
      net.load.set(f === 0 ? [0, 0, 0] : [f * (limb.i > c * 2 + 1 ? -0.16 : 0.16), f, -f * 0.25], net.at(limb.i, limb.j));
    };
    // One hand and the other foot move together, two rungs at a time.
    const beats = low + 5;
    const pace = seconds / beats;
    for (let m = 0; m < beats; m++) for (const k of m % 2 ? [1, 2] : [0, 3]) {
      const limb = limbs[k];
      const begin = m * pace + (k > 1 ? pace * 0.22 : 0);
      time.over(pace * 0.36, (t) => put(limb, limb.on * (1 - ease(t))), begin);
      time.after(begin + pace * 0.38, () => {
        put(limb, 0);
        limb.j -= 4;
        limb.on = force * (k < 2 ? 0.8 : 1.25) * between(rng, 0.85, 1.12);
        if (limb.j > 0 && limb.j < net.down) wet(net.place(limb.i, limb.j, 0), net.place(limb.i, limb.j, 1) + at.r * 1.4, k < 2 ? 3 : 5, 18);
      });
      time.over(pace * 0.4, (t) => put(limb, limb.on * ease(t)), begin + pace * 0.4);
    }
    time.over(0.4, (t) => limbs.forEach((l) => put(l, l.on * (1 - ease(t)))), beats * pace + pace);
    time.after(beats * pace + pace + 0.45, () => {
      for (const l of limbs) put(l, 0);
      climbing--;
    });
  };

  /** The rope: let down by the arm's length with a weight in it, gone below, and drawn up light; it waits once. */
  const lower = () => {
    hangs = true;
    busy++;
    const tall = at.line.r * 15;
    const [start, end] = [-tall - 30, s.height + 30];
    [line.low, line.weight, line.sway, line.turn] = [start, 1, 0, 0.12];
    time.over(2.6, (t) => (dawn = ease(t)), 0.1);
    const pulls = 7;
    for (let k = 0; k < pulls; k++) {
      const from = start + ((end - start) * k) / pulls;
      time.over(0.38, (t) => (line.low = from + ((end - start) / pulls) * ease(t)), 0.15 + k * 0.52);
      time.after(0.15 + k * 0.52 + 0.36, () => {
        swing += (k % 2 ? -1 : 1) * 26;
        wet(line.x, clamp(line.low + tall, 0, s.height), 3, 14);
      });
    }
    const down = 0.15 + pulls * 0.52 + 0.5;
    time.after(down, () => {
      line.weight = 0;
      swing += 150;
      wet(line.x, s.height * 0.3, 5, 10);
    });
    const wait = s.phone ? s.ink.top - tall * 1.15 : s.height * 0.42;
    time.over(1.5, (t) => (line.low = end + (wait - end) * ease(t)), down + 0.25);
    time.over(3.4, (t) => (line.turn = 0.12 + Math.sin(t * Math.PI * 1.5) * 0.7 * (1 - t * 0.4)), down + 0.25);
    time.after(down + 1.75, () => {
      swing += 60;
      wet(line.x, wait + tall, 4, 12);
    });
    const up = down + 3;
    time.over(1.5, (t) => (line.low = wait + (start - 40 - wait) * t * t), up);
    time.over(2.6, (t) => (dawn = 1 - ease(t)), up - 0.3);
    time.after(up + 1.55, () => {
      hangs = false;
      line.low = -400;
    });
    time.after(up + 2.4, () => busy--);
  };

  return {
    stroke: ({ from, to, speed }) => {
      const slip = net.pull(from, to);
      if (slip) {
        shed(slip.x, slip.y, speed > 700 ? 6 : 3);
        // The faster the hand runs along, the harder the ropes spring back.
        const n = net.nearest(slip.x, slip.y);
        const [dx, dy] = [to.x - from.x, to.y - from.y];
        const hard = Math.min(1100, speed * 0.55) / (Math.hypot(dx, dy) || 1);
        net.jerk(n.i, n.j, dx * hard, dy * hard + 120, 260, step * 0.9);
      }
      if (hangs && Math.hypot(to.x - line.x, 0) < 60 && to.y < line.low + at.line.r * 15) swing += clamp((to.x - from.x) * 5, -160, 160);
      pushed += clamp((to.x - from.x) * 0.004, -0.2, 0.2);
      calm = 0;
    },
    click: (go, x, y) => {
      const n = net.nearest(x, y);
      if (go === 3 && !hangs) lower();
      else if (go === 2 && climbing === 0) {
        climb(Math.round((n.i - 1) / 2 - 0.5), 3.6, 1.15);
        net.jerk(n.i, n.j, 0, 420, -60);
      } else {
        // A tug from below: down, and all of it answers.
        net.jerk(n.i, n.j, 0, 1150, 160, step * 0.75);
        time.after(0.16, () => net.jerk(n.i, n.j, 0, 520, 0, step));
        shed(n.i % 2 ? x : net.place(n.i, n.j, 0), net.place(n.i, n.j, 1), 6, step * 2.1);
      }
      calm = 0;
    },
    alone: () => {
      if (climbing === 0 && !hangs) climb(s.phone ? 0 : COLS - 3, 4.6, 1);
    },
    step: (dt) => {
      calm += dt;
      if (net.held && calm > 0.4) {
        net.letGo();
      }
      net.step(dt);
      pushed *= Math.exp(-dt * 1.4);
      smoke += dt * (0.55 + Math.abs(pushed) * 5 + dawn * 0.5) * (busy || climbing || net.moving ? 1 : 0);
      if (hangs) {
        const long = Math.max(120, line.low + 200);
        swing += (-line.sway * (980 / long) * 3.2 - swing * (line.weight ? 1.5 : 0.9)) * dt;
        line.sway = clamp(line.sway + swing * dt, -46, 46);
      }
      for (let k = drops.length - 1; k >= 0; k--) {
        const d = drops[k];
        d.vy += 1500 * dt;
        d.y += d.vy * dt;
        if (d.y > s.height + 10) drops.splice(k, 1);
      }
      return net.moving || busy > 0 || climbing > 0 || drops.length > 0 || calm < 0.45;
    },
    points: () => {
      ropes.begin();
      drawNet(ropes, net);
      drawLine(ropes, line);
      return ropes.points;
    },
    bits: (out) => {
      drops.forEach((d, k) => out.set([d.x, d.y, at.r * 4, d.size * (1 + Math.min(1.6, d.vy / 420)), 0, 0, 0, 0, d.long * (1 + d.vy / 700), smoothstep(0, 40, d.vy) * 0.9], k * BIT));
      return drops.length;
    },
    values: () => {
      const lift = at.firm.map((row) => Array.from({ length: 8 }, (_, k) => net.shift(row, s.ink.left + (s.ink.width * k) / 7)));
      const four = (row: number, from: number) => lift[row].slice(from, from + 4).map((v) => v[1]);
      return {
        uLand: at.land, uRope: at.r, uDawn: dawn, uSmoke: smoke, uNarrow: at.narrow ? 1 : 0, uRung: at.firm.map((row) => at.ys[row]),
        uShift: lift.map((row) => row.reduce((m, v) => m + v[0], 0) / row.length),
        uLiftA: four(0, 0), uLiftB: four(0, 4), uLiftC: four(1, 0), uLiftD: four(1, 4), uLiftE: four(2, 0), uLiftF: four(2, 4),
      };
    },
    bones: () => Array.from({ length: 6 }, () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]).flat(),
    shade: () => ({ left: -90, top: -70, width: Math.min(s.width, at.xs[COLS - 1] + 180) + 110, height: s.height + 130 }),
    middle: () => ({ x: at.xs[COLS - 2], y: s.phone ? s.ink.top + s.ink.height * 0.5 : s.height * 0.5 }),
  };
}

export const PEOPLE = [
  [0.5, 1], [0.5, 0.72], [0.505, 0.66], [0.478, 0.56], [0.482, 0.47], [0.505, 0.42], [0.47, 0.41], [0.43, 0.445], [0.405, 0.39], [0.38, 0.33], [0.375, 0.26], [0.395, 0.19], [0.44, 0.17], [0.475, 0.185],
  [0.5, 0.145], [0.56, 0.115], [0.6, 0.075], [0.62, 0.045], [0.66, 0.05], [0.68, 0.07], [0.7, 0.03], [0.74, 0.02], [0.83, 0.045], [0.84, 0.15], [0.82, 0.2], [0.845, 0.32], [0.83, 0.42], [0.845, 0.52], [0.85, 0.65], [0.88, 0.75], [0.9, 0.87], [0.945, 0.95], [0.93, 1],
] as const;

export const CLIFF_NET: MeshSpec = {
  id: "cliff-net", picture: "vDKRMZGFTKP9nQolzeSB1rB1w6p", people: PEOPLE,
  room: ROOM, skin: SKIN, bit: DROP, uniforms: UNIFORMS, sun: [0.6, -0.45, 0.66], alone: [0.4, 21, 32],
  mesh: () => {
    const weave = { xs: Array.from({ length: COLS }, (_, k) => k), ys: Array.from({ length: ROWS }, (_, k) => k), firm: [], from: 0, to: 0, r: 1 };
    const net = new Net(weave);
    const ropes = new Ropes(ringsOf(net.across, net.down));
    const order: number[] = [];
    drawNet(ropes, net, order);
    drawLine(ropes, { x: 0, low: -400, sway: 0, weight: 0, turn: 0, r: 1 }, order);
    return { points: Array.from(ropes.points), order };
  },
  play,
};
