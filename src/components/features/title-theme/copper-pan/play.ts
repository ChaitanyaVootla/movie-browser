/** What happens in and over the pan: the wrist, the hand that holds it, slices that fly, fall out and are thrown back, and the brandy on every third go. Pure. */
import { clamp, lerp, smoothstep, type Rng } from "../kit";
import { createAir, type Air } from "./air";
import { newBlaze, stepBlaze } from "./blaze";
import { FAR, COS, SIN, onLevel, type View } from "./camera";
import type { CopperPanParams } from "./params";
import { createPile, FALL, type Aim, type Bounds, type Pile, type Slice } from "./pile";
import { REST, RING } from "./poses";
import { RIM_R, RIM_Y, SLICES, STAND } from "./shape";
import { axes, between, copyPose, setTurn, still, turn, type Pose } from "./solid";
import { held, lasts, wrist, type Hold, type Move } from "./wrist";

/** How heavy the pan is in the hand: it follows with this many radians per second. */
const FOLLOW = 15;
const REACH = { side: 1.05, up: 1.5, down: 0.12 } as const;
/** A stray is left alone for so long, then it finds its own way back. */
const ALONE_S = 5;

interface Lob {
  t: number;
  long: number;
  from: Pose;
  x: number;
  z: number;
  top: number;
  spin: number;
}
/** One slice in the great moment: up into the flame, hanging, down to its place in the ring. */
interface Float {
  from: Pose;
  hang: Pose;
  /** When it leaves the ring in the air, and how it turned until then. */
  down: number;
  spin: number;
}

const SHOW = { rise: 0.75, hang: 1.35, gap: 0.1, fall: 0.42 } as const;

export interface Play {
  pan: Pose;
  slices: readonly Slice[];
  air: Air;
  readonly heat: number;
  readonly blaze: number;
  readonly time: number;
  step: (dt: number) => void;
  /** Slept for so long: only clocks go on. */
  rest: (seconds: number) => void;
  /** 2: every frame; 1: only air moves; 0: nothing does. */
  busy: () => 0 | 1 | 2;
  /** Seconds until something begins by itself. */
  next: () => number;
  room: (view: View, spin: number, bounds: Bounds) => void;
  near: (at: { x: number; y: number } | null) => boolean;
  /** A click: a flick of the wrist, or a stray that is thrown back. */
  toss: (x: number, y: number) => void;
  grab: (x: number, y: number) => "pan" | "slice";
  drag: (x: number, y: number) => void;
  drop: () => void;
  strayAt: (x: number, y: number) => Slice | null;
  force: (what: "wave" | "flick" | "brandy" | "stray" | "wisp") => void;
}

export function createPlay(params: CopperPanParams, rng: Rng): Play {
  const at = (poses: typeof REST) => poses.map((p) => [p[0], p[1] + STAND, ...p.slice(2)]);
  const pile: Pile = createPile(rng, at(REST));
  const { slices } = pile;
  const air = createAir(rng);
  const flame = newBlaze();
  const pan = still();
  const body = still();
  const aim: Aim = { ax: 1, az: 0, turns: 1, boost: 1, lead: 1 };
  const hold: Hold = { away: 0, up: 0, side: 0, tip: 0, roll: 0 };
  const lobs = new Map<Slice, Lob>();
  const alone = new Map<Slice, number>();
  const hand = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  const goal = { x: 0, y: 0, z: 0 };
  let view: View | null = null;
  let spin = 0;
  let move: { name: Move; t: number; strength: number; roll: number } | null = null;
  let grabbed: { what: "pan"; x: number; y: number } | { what: "slice"; slice: Slice; dx: number; dy: number; z: number } | null = null;
  let pointer: { x: number; y: number } | null = null;
  let show: { t: number; parts: Float[]; ends: number } | null = null;
  let time = 0;
  let heat = 0.25;
  let lean = 0;
  let goes = 0;
  let opened = false;
  let begins = params.first;
  let puffIn = 0;
  let wisps = 1;
  let settled = REST.length > 0;

  held(hold, 1, 0, body);
  copyPose(body, pan);
  pile.place(body);

  function flick(name: Move, strength: number, turns: number, roll = 0): void {
    if (show) return;
    move = { name, t: 0, strength, roll };
    aim.turns = turns;
    aim.lead = 1;
    aim.boost = 1;
    settled = false;
    pile.wake();
  }

  /** Thrown back by hand: up first, then over the rim and in. */
  function lob(s: Slice): void {
    if (lobs.has(s) || show) return;
    const top = STAND + RIM_Y + 0.75 + 0.3 * rng();
    const up = Math.sqrt((2 * Math.max(0.1, top - s.y)) / FALL);
    const down = Math.sqrt((2 * (top - STAND - RIM_Y - 0.1)) / FALL);
    const from = still();
    copyPose(s, from);
    const [a, r] = [rng() * Math.PI * 2, 0.3 * rng()];
    lobs.set(s, { t: 0, long: up + down, from, x: Math.cos(a) * r, z: Math.sin(a) * r, top, spin: Math.PI * (rng() < 0.5 ? 2 : 3) });
    s.held = true;
    alone.delete(s);
    settled = false;
    pile.wake();
  }

  function stepLobs(dt: number): void {
    for (const [s, l] of lobs) {
      l.t += dt;
      const t = Math.min(l.t, l.long);
      const up = Math.sqrt((2 * Math.max(0.1, l.top - l.from.y)) / FALL);
      const over = smoothstep(up * 0.35, l.long, t);
      const before = { x: s.x, y: s.y, z: s.z };
      s.x = lerp(l.from.x, body.x + l.x, over);
      s.z = lerp(l.from.z, body.z + l.z, over);
      s.y = l.top - 0.5 * FALL * (t - up) ** 2;
      const [ax, az] = [-(l.from.z - body.z), l.from.x - body.x];
      const n = Math.hypot(ax, az) || 1;
      setTurn(s, ax / n, 0, az / n, 0);
      const q = still();
      setTurn(q, ax / n, 0, az / n, l.spin * (t / l.long));
      multiply(q, l.from, s);
      axes(s, s.m);
      if (l.t >= l.long) {
        s.held = false;
        [s.vx, s.vy, s.vz] = [(s.x - before.x) / dt, (s.y - before.y) / dt, (s.z - before.z) / dt].map((v) => clamp(v, -7, 7));
        const w = l.spin / l.long;
        [s.wx, s.wy, s.wz] = [(ax / n) * w * 0.4, 0, (az / n) * w * 0.4];
        lobs.delete(s);
      }
    }
  }

  /** The brandy: everything goes up in the flame, hangs in the evening, and comes down in a ring. */
  function brandy(): void {
    if (show) return;
    const parts = slices.map((s, i): Float => {
      lobs.delete(s);
      s.held = true;
      const from = still();
      copyPose(s, from);
      const hang = still();
      const last = i === slices.length - 1;
      const a = (i / (slices.length - 1)) * Math.PI * 2;
      // A crown in two rows, so that turning they never touch.
      const r = last ? 0 : i % 2 ? 0.98 : 0.8;
      hang.x = Math.cos(a) * r;
      hang.z = Math.sin(a) * r * 0.85;
      hang.y = STAND + 1.52 + (last ? 0.25 : i % 2 ? 0.2 : -0.2) - Math.sin(a) * 0.1;
      setTurn(hang, 1, 0, 0, 0.95 + 0.25 * Math.sin(a * 3));
      return { from, hang, down: SHOW.rise + SHOW.hang + i * SHOW.gap, spin: (rng() < 0.5 ? -1 : 1) * (2.4 + rng()) };
    });
    show = { t: 0, parts, ends: SHOW.rise + SHOW.hang + slices.length * SHOW.gap + SHOW.fall };
    move = { name: "flick", t: 0, strength: 0.8, roll: 0 };
    settled = false;
    air.spit(0, STAND + 0.1, 0, 10, 1.1);
  }

  const q1 = still();
  const q2 = still();
  function stepShow(dt: number): void {
    if (!show) return;
    show.t += dt;
    const { t, parts } = show;
    parts.forEach((p, i) => {
      const s = slices[i];
      const [rx, ry, rz, ...rq] = RING[i] ?? REST[i];
      // The hanging ring turns slowly as a whole, each slice on its own as well.
      const around = 0.55 * Math.max(0, Math.min(t, p.down) - SHOW.rise * 0.5);
      const [c, n] = [Math.cos(around), Math.sin(around)];
      const [hx, hz] = [p.hang.x * c - p.hang.z * n, p.hang.x * n + p.hang.z * c];
      const bob = 0.05 * Math.sin(t * 2.1 + i);
      const own = p.spin * Math.min(t, p.down);
      setTurn(q1, 0.35, 0.86, 0.37, own);
      multiply(q1, p.hang, q2);
      if (t < p.down) {
        const u = clamp((t - 0.24 - 0.02 * i) / SHOW.rise, 0, 1);
        const e = 1 - (1 - u) ** 3;
        between(p.from, q2, e, s);
        s.x = lerp(p.from.x + body.x, hx, e);
        s.y = lerp(p.from.y + (body.y - STAND) * (1 - e), p.hang.y + bob, e);
        s.z = lerp(p.from.z + body.z, hz, e);
      } else {
        const u = clamp((t - p.down) / SHOW.fall, 0, 1);
        between(q2, { x: 0, y: 0, z: 0, qx: rq[0], qy: rq[1], qz: rq[2], qw: rq[3] }, smoothstep(0, 0.85, u), s);
        const e = smoothstep(0, 0.9, u);
        s.x = lerp(hx, rx, e);
        s.z = lerp(hz, rz, e);
        s.y = lerp(p.hang.y + bob, ry + STAND, u * u);
        if (u >= 1 && p.spin !== 0) {
          p.spin = 0;
          air.spit(rx, STAND + 0.08, rz, 2, 0.6);
        }
      }
      axes(s, s.m);
    });
    if (t < show.ends) return;
    show = null;
    for (const s of slices) {
      s.held = false;
      [s.vx, s.vy, s.vz, s.wx, s.wy, s.wz] = [0, 0, 0, 0, 0, 0];
    }
    pile.wake(true);
  }

  /** The pan where wrist and hand have it. */
  function stepPan(dt: number): void {
    if (move) {
      move.t += dt;
      wrist(move.name, Math.min(move.t, lasts(move.name)), move.strength, hold);
      hold.roll = move.roll * hold.tip;
      if (move.t >= lasts(move.name)) move = null;
    } else Object.assign(hold, { away: 0, up: 0, side: 0, tip: 0, roll: 0 });
    const n = 4;
    const h = dt / n;
    const k = grabbed?.what === "pan" ? FOLLOW : 9;
    for (let i = 0; i < n; i++) {
      for (const e of ["x", "y", "z"] as const) {
        const v = `v${e}` as const;
        hand[v] += ((goal[e] - hand[e]) * k * k - 2 * 0.82 * k * hand[v]) * h;
        hand[e] += hand[v] * h;
      }
    }
    if (hand.y < 0) {
      hand.y = 0;
      hand.vy = Math.max(0, hand.vy);
    }
    // Lifted in a hurry, or pulled back, its far side comes up first.
    const go = hand.vx * aim.ax + hand.vz * aim.az;
    const across = -hand.vx * aim.az + hand.vz * aim.ax;
    const lifted = smoothstep(0.02, 0.3, hand.y);
    hold.tip += clamp(hand.vy * 0.035 - go * 0.045, -0.2, 0.34) * lifted;
    hold.roll += clamp(across * 0.05, -0.22, 0.22) * lifted;
    held(hold, aim.ax, aim.az, body);
    body.x += hand.x;
    body.y += hand.y;
    body.z += hand.z;
    setTurn(q1, 0, 1, 0, -spin);
    pan.x = body.x;
    pan.y = body.y;
    pan.z = body.z;
    multiply(body, q1, pan);
  }

  const handBusy = () => grabbed !== null || Math.abs(hand.x) + Math.abs(hand.y) + Math.abs(hand.z) + 0.1 * (Math.abs(hand.vx) + Math.abs(hand.vy) + Math.abs(hand.vz)) > 0.004;

  function step(dt: number): void {
    time += dt;
    stepPan(dt);
    if (show) stepShow(dt);
    else {
      stepLobs(dt);
      const before = settled ? null : slices.map((s) => s.touch);
      if (!settled) pile.step(dt, body, aim);
      else pile.place(body);
      if (before) {
        slices.forEach((s, i) => {
          // Fallen into hot oil: it spits.
          if (s.touch && !before[i] && s.vy < 0.5 && Math.hypot(s.x - body.x, s.z - body.z) < 0.9) {
            air.spit(s.x, body.y + 0.06, s.z, 1 + Math.floor(rng() * 3), 0.75);
            heat = Math.min(1, heat + 0.06);
          }
        });
      }
      for (const s of slices) {
        if (s.out && !s.held) {
          const t = (alone.get(s) ?? 0) + dt;
          alone.set(s, t);
        } else alone.delete(s);
      }
      if (pile.calm && !move && !handBusy() && lobs.size === 0) settled = true;
    }
    const near = pointer && view ? closeness(pointer) : 0;
    const want = Math.max(0.12, near * 0.85, move || show ? 0.9 : 0, grabbed ? 0.8 : 0);
    heat += (want - heat) * (1 - Math.exp(-dt * (want > heat ? 3 : 0.8)));
    const push = pointer && view ? clamp((view.cx - pointer.x) / (view.scale * 1.6), -1, 1) * near : 0;
    lean += (push - lean) * (1 - Math.exp(-dt * 1.6));
    const burning = show !== null && show.t > 0.18 && show.t < SHOW.rise + SHOW.hang * 0.62;
    stepBlaze(flame, dt, burning);

    puffIn -= dt;
    if (puffIn <= 0 && (heat > 0.32 || wisps > 0)) {
      const [a, r] = [rng() * Math.PI * 2, 0.55 * Math.sqrt(rng())];
      air.steam(body.x + Math.cos(a) * r, body.z + Math.sin(a) * r, 0.55 + 0.45 * heat);
      puffIn = lerp(1.1, 0.34, heat) * (0.7 + 0.6 * rng());
      wisps--;
    }
    if (heat > 0.4 && rng() < dt * 5 * (heat - 0.3)) {
      const s = slices[Math.floor(rng() * SLICES.length)];
      if (!s.out && s.touch) air.spit(s.x + (rng() - 0.5) * 0.4, body.y + 0.05, s.z + (rng() - 0.5) * 0.4, 1, 0.62);
    }
    air.step(dt, lean, flame.value, body, time);

    begins -= dt;
    if (begins <= 0 && !grabbed && !move && !show) {
      if (!opened) {
        opened = true;
        flick("wave", 1, 1);
      } else {
        const stray = slices.find((s) => (alone.get(s) ?? 0) > ALONE_S);
        if (stray) lob(stray);
        else wisps = 2;
      }
      begins = params.every * (0.7 + 0.6 * rng());
    } else if (begins > 1 && [...alone.values()].some((t) => t > ALONE_S)) begins = 0.6 + rng();
  }

  function closeness(p: { x: number; y: number }): number {
    if (!view) return 0;
    const [dx, dy] = [(p.x - view.cx) / view.scale, (p.y - view.cy + view.scale * 0.8) / view.scale];
    return 1 - smoothstep(0.9, 2.3, Math.hypot(dx, dy * 1.3));
  }

  function strayAt(x: number, y: number): Slice | null {
    if (!view) return null;
    for (const s of slices) {
      if (!s.out || lobs.has(s)) continue;
      const g = onLevel(view, x, y, s.y);
      if (Math.hypot(g.x - s.x, g.z - s.z) < s.def.r + 0.12) return s;
    }
    return null;
  }

  /** A slice in the fingers: on the wood it slides, higher up it comes over the pan's middle. */
  function carry(s: Slice, x: number, y: number, z0: number): { x: number; y: number; z: number } {
    const v = view as View;
    const flat = onLevel(v, x, y, s.def.h + 0.02);
    const up = (v.cy - y) / v.scale;
    let z = z0;
    let high = 0;
    for (let i = 0; i < 4; i++) {
      high = (up * (1 - (z * COS) / FAR) + z * SIN) / (COS + (up * SIN) / FAR);
      z = lerp(z0, 0, clamp(high / 1.3, 0, 1));
    }
    const low = s.def.h + 0.03;
    if (high < low) return { x: flat.x, y: low, z: flat.z };
    return { x: ((x - v.cx) * (FAR - high * SIN - z * COS)) / (v.scale * FAR), y: high, z };
  }

  return {
    pan, slices, air, step,
    rest(seconds) {
      begins -= seconds;
      for (const [s, t] of alone) alone.set(s, t + seconds);
    },
    get heat() {
      return heat;
    },
    get blaze() {
      return flame.value;
    },
    get time() {
      return time;
    },
    busy() {
      if (!settled || show || move || lobs.size || handBusy() || flame.value > 0 || air.dropCount) return 2;
      return air.puffCount || heat > 0.2 || Math.abs(lean) > 0.02 ? 1 : 0;
    },
    next: () => Math.max(0.05, begins),
    room(v, s, bounds) {
      view = v;
      spin = s;
      aim.ax = -Math.cos(s);
      aim.az = -Math.sin(s);
      Object.assign(pile.bounds, bounds);
    },
    near(p) {
      pointer = p;
      return p !== null && closeness(p) > 0.02;
    },
    toss(x, y) {
      const stray = strayAt(x, y);
      if (stray) {
        lob(stray);
        return;
      }
      if (show || (move && move.t < 0.34)) return;
      for (const s of slices) if (s.out) lob(s);
      opened = true;
      begins = Math.max(begins, 4);
      goes++;
      if (goes % 3 === 0 && flame.value === 0) brandy();
      else if (goes % 3 === 2) flick("flick", 1.08 * params.flick, 2, 0.35 * (rng() < 0.5 ? -1 : 1));
      else flick("flick", (0.97 + 0.06 * rng()) * params.flick, 1);
    },
    grab(x, y) {
      const s = strayAt(x, y);
      if (s && !show) {
        const g = onLevel(view as View, x, y, s.def.h);
        grabbed = { what: "slice", slice: s, dx: s.x - g.x, dy: 0, z: s.z };
        s.held = true;
        alone.delete(s);
        settled = false;
        pile.wake();
        return "slice";
      }
      grabbed = { what: "pan", x, y };
      aim.turns = 1;
      aim.lead = 0.6;
      aim.boost = 1.3;
      return "pan";
    },
    drag(x, y) {
      if (!grabbed || !view) return;
      if (grabbed.what === "slice") {
        const { slice: s, dx, z } = grabbed;
        const to = carry(s, x, y, z);
        to.x += dx * clamp(1 - to.y, 0, 1);
        const n = Math.hypot(s.m[3], s.m[4], s.m[5]);
        // It follows with a little weight and hangs back in the air.
        const from = { x: s.x, y: s.y, z: s.z };
        s.x = lerp(s.x, to.x, 0.55);
        s.y = lerp(s.y, to.y, 0.55);
        s.z = lerp(s.z, to.z, 0.55);
        s.vx = lerp(s.vx, clamp((s.x - from.x) * 60, -9, 9), 0.5);
        s.vy = lerp(s.vy, clamp((s.y - from.y) * 60, -9, 9), 0.5);
        s.vz = lerp(s.vz, clamp((s.z - from.z) * 60, -9, 9), 0.5);
        turn(s, 0, 0, clamp((from.x - s.x) * 0.8, -0.1, 0.1) * (n > 0 ? 1 : 0));
        axes(s, s.m);
        return;
      }
      if (show) return;
      if (settled) {
        settled = false;
        pile.wake();
      }
      const [dx, dy] = [(x - grabbed.x) / view.scale, (y - grabbed.y) / view.scale];
      goal.x = clamp(dx, -REACH.side, REACH.side);
      goal.y = clamp(-dy, 0, REACH.up) + 0.1 * smoothstep(0.05, 0.3, Math.abs(dx));
      goal.z = clamp(dy * 0.8, 0, REACH.down);
    },
    drop() {
      if (grabbed?.what === "slice") {
        const s = grabbed.slice;
        s.held = false;
        s.air = 0;
        // Let go over the pan or thrown towards it: it is led in.
        const toPan = -(s.x - body.x) * s.vx - (s.z - body.z) * s.vz;
        if (Math.hypot(s.x - body.x, s.z - body.z) < RIM_R + 0.7 && s.y > STAND + RIM_Y * 0.6) s.flying = true;
        else if (toPan > 1.2 || s.vy > 2) lob(s);
        pile.wake();
      }
      grabbed = null;
      goal.x = goal.y = goal.z = 0;
    },
    strayAt,
    force(what) {
      opened = true;
      if (what === "wave") flick("wave", 1, 1);
      if (what === "flick") flick("flick", params.flick, 1);
      if (what === "brandy") brandy();
      if (what === "wisp") wisps = 2;
      if (what === "stray") {
        const s = slices[1];
        [s.x, s.y, s.z] = [pile.bounds.x0 + 0.35, 0.3, 0.1];
        settled = false;
        pile.wake();
      }
    },
  };
}

/** `a` after `b`, into `out`. */
export function multiply(a: Pose, b: Pose, out: Pose): void {
  const [x, y, z, w] = [
    a.qw * b.qx + a.qx * b.qw + a.qy * b.qz - a.qz * b.qy,
    a.qw * b.qy - a.qx * b.qz + a.qy * b.qw + a.qz * b.qx,
    a.qw * b.qz + a.qx * b.qy - a.qy * b.qx + a.qz * b.qw,
    a.qw * b.qw - a.qx * b.qx - a.qy * b.qy - a.qz * b.qz,
  ];
  out.qx = x;
  out.qy = y;
  out.qz = z;
  out.qw = w;
}
