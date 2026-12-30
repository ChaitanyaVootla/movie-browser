/** What the box does over time and under the hand: twelve chocolates, their papers, the lid. Pure numbers, no page. */
import { clamp, type Point, type Rng } from "../kit";
import { before, project } from "./camera";
import type { Room } from "./layout";
import { lidPose, lidRests, newLid, stepLid } from "./lid";
import type { ChocolateBoxParams } from "./params";
import { CRUMB, MOST_CRUMBS, MOST_THREADS, THREAD } from "./renderer";
import { BALL } from "./box-mesh";
import { about, bodyAt, facing, mul, onBody, pull, setPose, spin as turned, still, turn, type Body, type Pose, type Quat, type V3 } from "./solid";
import { BOX, cellAt, COAT, COLS, FILL, FILLINGS, MANY, SORTS, type Filling } from "./sorts";
import { crumble, spin, stepCrumbs, stepStrands, writeCrumbs, writeStrands, type Crumb, type Strand } from "./strands";

const COATS: Record<number, V3> = { [COAT.dark]: [0.07, 0.027, 0.014], [COAT.milk]: [0.22, 0.09, 0.04], [COAT.white]: [0.8, 0.66, 0.44], [COAT.cocoa]: [0.16, 0.07, 0.033] };
/** What comes out one after the other when somebody takes them singly. */
export const ORDER: readonly Filling[] = ["caramel", "caramel", "cherry", "praline", "raspberry", "ball", "layers", "caramel", "mint", "orange", "honeycomb", "coconut", "pistachio", "coffee"];

type Act =
  | { kind: "home" }
  /** Thrown up a little; falls back by itself. */
  | { kind: "hop" }
  /** Taken out, turned, broken, put back. `at` is its place in the air, `wait` s before it goes. */
  | { kind: "take"; t: number; at: V3; wait: number; snap: number; end: number }
  | { kind: "held" }
  | { kind: "back"; t: number };

interface Paper {
  x: number;
  z: number;
  f: number;
  vx: number;
  vz: number;
  vf: number;
}
export interface Piece {
  h: [Body, Body];
  act: Act;
  open: boolean;
  fill: Filling;
  seed: number;
  /** Its own turn in the cup. */
  yaw: number;
  paper: Paper;
  /** Half 1 hangs on threads, falls, or is where it should be. */
  half: "with" | "hangs" | "falls";
  /** How long the threads let it hang down, and since when. */
  drop: number;
  dropped: number;
  hopped: number;
}

/** Dark, with green nuts, in the middle: caramel shows best in it. */
const SAMPLE = 6;
const FLOOR = BOX.floor + 0.012;
const G = 13;

export interface Play {
  readonly pieces: readonly Piece[];
  readonly halves: readonly Body[];
  readonly lid: Pose;
  readonly box: Pose;
  readonly papers: Float32Array;
  readonly fill: Float32Array;
  readonly threads: Float32Array;
  readonly crumbs: Float32Array;
  threadCount: number;
  crumbCount: number;
  ball: Body | null;
  room: (room: Room) => void;
  step: (dt: number) => void;
  busy: () => boolean;
  /** Seconds until something stirs by itself. */
  next: () => number;
  /** The clock runs on while nothing is drawn. */
  rest: (seconds: number) => void;
  at: (x: number, y: number) => number;
  onLid: (x: number, y: number) => boolean;
  stroke: (p: Point & { vx: number; vy: number }) => boolean;
  press: (i: number, x: number, y: number) => void;
  drag: (x: number, y: number) => void;
  release: () => void;
  click: (x: number, y: number) => boolean;
  force: (what: "calm" | "third" | "open" | "stir") => void;
}

export function createPlay(params: ChocolateBoxParams, rng: Rng): Play {
  let room: Room | null = null;
  let clock = 0;
  let nextStir = params.every;
  let goes = 0;
  let taken = 0;
  let held = -1;
  let hover = -1;
  let hand: V3 = [0, 0, 0];
  let handTurn = 0;
  let last: Point | null = null;
  let grand = 0;
  let reopen = -1;
  let opening = params.first;
  let moving = true;
  /** The one that breaks open by itself at the beginning, to show how it is done. */
  let sample = 0.35;
  const lid = newLid();
  const lidAt = still();
  const box = still();
  const strands: Strand[] = [];
  const crumbs: Crumb[] = [];
  const fill = new Float32Array(MANY * 4);
  const papers = new Float32Array(MANY * 4);
  const threadData = new Float32Array(MOST_THREADS * THREAD);
  const crumbData = new Float32Array(MOST_CRUMBS * CRUMB);

  const pieces: Piece[] = SORTS.map((_, i) => {
    const b = () => bodyAt([0, 0, 0], [0, 0, 0, 1]);
    return { h: [b(), b()], act: { kind: "home" }, open: false, fill: ORDER[i % ORDER.length], seed: rng(), yaw: (rng() - 0.5) * 0.3, paper: { x: 0, z: 0, f: 0, vx: 0, vz: 0, vf: 0 }, half: "with", drop: 0, dropped: 0, hopped: -9 };
  });
  const halves = pieces.flatMap((p) => p.h);

  const homeAt = (i: number, y = FLOOR): V3 => {
    const [x, z] = cellAt(i);
    return turned(about(1, room?.yaw ?? 0), [x, y, z]);
  };
  const homeTurn = (i: number): Quat => about(1, (room?.yaw ?? 0) + pieces[i].yaw);

  /** Where a half lies in its cup: whole, or broken with its inside up. */
  function lying(i: number, side: 0 | 1): readonly [V3, Quat] {
    const [p, s] = [pieces[i], SORTS[i]];
    const [at, q] = [homeAt(i), homeTurn(i)];
    if (!p.open) return [at, q];
    const out = side === 0 ? 1 : -1;
    if (s.h > 0.5) {
      const w = turned(q, [out * 0.17, 0, -0.06]);
      return [[at[0] + w[0], at[1], at[2] + w[2]], mul(q, about(1, out * 0.8))];
    }
    const tip = 1.22;
    const w = turned(q, [out * 0.0, s.rx * Math.sin(tip) * 0.98, 0]);
    return [[at[0] + w[0], at[1] + w[1], at[2] + w[2]], mul(q, about(2, -out * tip))];
  }

  /** Held out to us, opened like a book by `gap`. */
  function shown(at: V3, base: Quat, side: 0 | 1, gap: number, open: number): readonly [V3, Quat] {
    const out = side === 0 ? 1 : -1;
    if (grand && open) {
      // Twelve side by side: one half shows its inside, the other looks over its shoulder.
      const v = turned(base, side === 0 ? [0.14, -0.03, 0.12] : [-0.2 - gap * 0.35, 0.1, -0.34]);
      return [[at[0] + v[0], at[1] + v[1], at[2] + v[2]], mul(base, about(1, out * (side === 0 ? 1.45 : 1.05)))];
    }
    const w = turned(base, [out * (0.27 * open + gap / 2), 0, 0]);
    return [[at[0] + w[0], at[1] + w[1], at[2] + w[2]], mul(base, about(1, out * 0.78 * open))];
  }

  const rustle = (i: number, x: number, z: number, f: number) => {
    const p = pieces[i].paper;
    p.vx += x;
    p.vz += z;
    p.vf += f;
  };
  const cut = (i: number) => {
    for (let k = strands.length - 1; k >= 0; k--) if (strands[k].of === i) strands.splice(k, 1);
  };
  const close = (i: number) => {
    cut(i);
    pieces[i].open = false;
    pieces[i].half = "with";
  };

  function snap(i: number, filling: Filling): void {
    const p = pieces[i];
    cut(i);
    p.fill = filling;
    p.seed = rng();
    p.open = true;
    fill.set([FILL[filling], 0, 0, p.seed * 9], i * 4);
    const s = SORTS[i];
    strands.push(...spin(i, filling, (s.rx + s.rz) / 2, s.h, rng, p.h));
    crumbs.push(...crumble(onBody(p.h[0], [0, s.h / 2, 0]), COATS[s.coat], grand ? 6 : 15, rng));
    if (filling === "ball") {
      const at = onBody(p.h[0], [0, s.h / 2, 0]);
      // Up, and out over our edge of the bench: never across him.
      play.ball = { ...bodyAt(at, [0, 0, 0, 1]), vx: -0.25 - 0.45 * at[0], vy: grand ? 2.6 : 4.8, vz: 2.5 + 0.5 * rng(), wx: 7, wy: 1, wz: 3 };
    }
  }
  const nextFilling = (): Filling => ORDER[taken++ % ORDER.length];

  function fresh(): void {
    pieces.forEach((p, i) => {
      close(i);
      p.act = { kind: "home" };
      p.yaw = (rng() - 0.5) * 0.35;
      const [at, q] = lying(i, 0);
      p.h.forEach((b) => Object.assign(b, bodyAt(at, q)));
    });
  }

  function lay(i: number): void {
    const p = pieces[i];
    p.act = { kind: "back", t: 0 };
  }

  function stepPiece(i: number, dt: number): number {
    const p = pieces[i];
    const s = SORTS[i];
    const act = p.act;
    let rest = 0;
    if (act.kind === "take") {
      act.t += dt;
      const t = act.t - act.wait;
      if (t < 0) return 1;
      const home = homeAt(i);
      if (t < 0.13) {
        // Down first: it gathers itself, the paper with it.
        if (t - dt <= 0) rustle(i, 0, 0, -1.6);
        for (const side of [0, 1] as const) {
          const [at, q] = lying(i, side);
          pull(p.h[side], [at[0], at[1] - 0.035, at[2]], q, 500, 0.8, dt);
        }
        return 1;
      }
      if (t - dt < 0.13) {
        rustle(i, 0, 0, 5);
        if (p.open) close(i);
      }
      if (t >= act.snap && t - dt < act.snap) snap(i, grand ? FILLINGS[(i * 5 + goes) % MANY] : nextFilling());
      if (t > act.end) {
        lay(i);
        return 1;
      }
      const up = clamp((t - 0.13) / 0.5, 0, 1);
      const e = 1 - (1 - up) ** 3;
      const round = (1 - e) * Math.PI * 2;
      const base = facing((room?.yaw ?? 0) * (1 - e) + round, -0.36 * e, 0.05 * Math.sin(t * 2.1 + i));
      const at: V3 = [home[0] + (act.at[0] - home[0]) * e, home[1] + (act.at[1] - home[1]) * e + 0.02 * Math.sin(t * 2.6 + i), home[2] + (act.at[2] - home[2]) * e];
      const after = t - act.snap;
      const open = after > 0 ? 1 : 0;
      // Pulled apart: with a jerk first, then slowly, so that the threads grow thin.
      const gap = after > 0 ? 0.1 + 0.62 * (1 - Math.exp(-after * 1.5)) * (grand ? 0.35 : 1) : after > -0.09 ? -0.0 : 0;
      for (const side of [0, 1] as const) {
        const [a, q] = shown(at, base, side, gap, open);
        pull(p.h[side], a, q, after > 0 ? 210 : 330, after > 0 ? 0.42 : 0.75, dt, after > 0 ? 170 : 420, after > 0 ? 0.4 : 0.8);
      }
      return 1;
    }
    if (act.kind === "held") {
      const [a, b] = p.h;
      const home = homeAt(i);
      const away = Math.hypot(hand[0] - home[0], hand[1] - home[1] - 0.3, hand[2] - home[2]);
      if (!p.open && away > 1.6 && Math.hypot(a.x - home[0], a.y - home[1], a.z - home[2]) > 1.3) {
        snap(i, nextFilling());
        p.half = "hangs";
        p.drop = 0.28;
        p.dropped = 0;
        b.vx *= 0.2;
        b.vy = -0.6;
        b.vz *= 0.2;
      }
      // It leans after the hand, and turns with it.
      const roll = clamp(-a.vx * 0.07, -0.5, 0.5);
      const pitch = clamp(a.vy * 0.03, -0.3, 0.3);
      const base = p.open ? mul(facing(0, -0.5, 1.0 + roll * 0.5), about(1, 0.35 + handTurn * 0.2)) : facing((room?.yaw ?? 0) + handTurn, -0.12 + pitch, roll);
      const w = turned(base, [p.open ? 0.12 : 0, s.h * 0.5, 0]);
      const at: V3 = [hand[0] - w[0], hand[1] - w[1], hand[2] - w[2]];
      pull(a, at, base, 420, 0.72, dt, 260, 0.6);
      if (p.half === "with") pull(b, at, base, 420, 0.72, dt, 260, 0.6);
      else fall(i, dt);
      return 1;
    }
    if (act.kind === "hop") {
      for (const side of [0, 1] as const) {
        const b = p.h[side];
        const [at, q] = lying(i, side);
        const [x, y, z] = [at[0], b.y, at[2]];
        pull(b, [x, y, z], q, 90, 0.6, dt, 70, 0.35);
        b.vy -= G * dt;
        b.y += b.vy * dt;
        if (b.y < at[1] && b.vy < 0) {
          if (side === 0) rustle(i, 0, 0, clamp(-b.vy, 0, 4) * 1.5);
          b.y = at[1];
          b.vy *= -0.26;
          if (Math.abs(b.vy) < 0.5) p.act = { kind: "home" };
        }
      }
      return 1;
    }
    if (act.kind === "back") {
      act.t += dt;
      // Over its cup first, then in.
      for (const side of [0, 1] as const) {
        if (side === 1 && p.half === "falls" && act.t < 0.35) {
          fall(i, dt);
          continue;
        }
        const b = p.h[side];
        const [at, q] = lying(i, side);
        const far = Math.hypot(b.x - at[0], b.z - at[2]);
        const y = Math.max(at[1], Math.min(0.95, far * 2.2 - 0.12));
        pull(b, [at[0], y, at[2]], q, 130, 0.78, dt, 110, 0.6);
        if (b.y < at[1]) {
          if (b.vy < -0.7) rustle(i, (rng() - 0.5) * 3, (rng() - 0.5) * 3, -b.vy * 1.4);
          b.y = at[1];
          b.vy = Math.max(0, -b.vy * 0.2);
        }
      }
      if (act.t > 0.9) {
        p.act = { kind: "home" };
        p.half = "with";
      }
      return 1;
    }
    const lift = i === hover && !lid.going && lid.u === 1 ? 0.075 : 0;
    for (const side of [0, 1] as const) {
      const [at, q] = lying(i, side);
      rest = Math.max(rest, pull(p.h[side], [at[0], at[1] + lift, at[2]], lift ? mul(about(0, 0.1), q) : q, 240, 0.6, dt, 200, 0.45));
    }
    return rest;
  }

  /** The lower half: hanging on its threads, or let go. */
  function fall(i: number, dt: number): void {
    const p = pieces[i];
    const s = SORTS[i];
    const [a, b] = p.h;
    p.dropped += dt;
    const on = strands.some((q) => q.of === i && q.a && q.b);
    if (p.half === "hangs" && !on) p.half = "falls";
    b.vy -= G * dt;
    if (p.half === "hangs") {
      // Caramel gives way slowly under the weight.
      p.drop = 0.3 + 1.0 * (1 - Math.exp(-p.dropped * 0.75));
      const [from, to] = [onBody(a, [0, s.h / 2, 0]), onBody(b, [0, s.h / 2, 0])];
      const d: V3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
      const l = Math.hypot(...d) || 1e-3;
      if (l > p.drop) {
        const n: V3 = [d[0] / l, d[1] / l, d[2] / l];
        const speed = (b.vx - a.vx) * n[0] + (b.vy - a.vy) * n[1] + (b.vz - a.vz) * n[2];
        const f = ((l - p.drop) * 190 + Math.max(0, speed) * 13) * dt;
        b.vx -= n[0] * f;
        b.vy -= n[1] * f;
        b.vz -= n[2] * f;
      }
      // Its broken side looks up along the threads, a little towards us.
      const up: V3 = [-d[0] / l, -d[1] / l + 0.25, -d[2] / l + 0.55];
      const m = Math.hypot(...up);
      const roll = Math.atan2(up[1], up[0]);
      const q = mul(about(0, -Math.asin(clamp(up[2] / m, -1, 1)) * 0.5), mul(about(2, roll), about(1, -0.45)));
      const keep = [b.x, b.y, b.z, b.vx, b.vy, b.vz] as const;
      pull(b, [b.x, b.y, b.z], q, 1, 1, dt, 60, 0.28);
      [b.x, b.y, b.z, b.vx, b.vy, b.vz] = keep;
      const drag = Math.exp(-1.1 * dt);
      b.vx *= drag;
      b.vz = (b.vz - b.z * 0 + (a.z - b.z) * 12 * dt) * drag;
    } else turn(b, b.wx * dt, b.wy * dt, b.wz * dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    const floor = ground(b.x, b.z) + 0.12;
    if (b.y < floor && b.vy < 0) {
      b.y = floor;
      b.vy *= -0.3;
      b.vx *= 0.6;
      b.vz *= 0.6;
    }
    // Lost: it finds its own way home.
    if (p.half === "falls" && p.dropped > 0.2 && Math.abs(b.vy) < 0.4 && b.y < floor + 0.05 && p.act.kind === "held") {
      const [at, q] = lying(i, 1);
      pull(b, [at[0], Math.max(at[1], 0.5), at[2]], q, 60, 0.9, dt);
    }
  }

  function ground(x: number, z: number): number {
    if (!room) return 0;
    const [a, , c] = turned(about(1, -room.yaw), [x, 0, z]);
    if (Math.abs(a) < BOX.x + 0.1 && Math.abs(c) < BOX.z + 0.1) return 0.4;
    return x < room.bench.x && z < 3.5 ? 0 : -9;
  }

  function stepBall(dt: number): void {
    const b = play.ball;
    if (!b) return;
    b.vy -= G * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    turn(b, b.wx * dt, b.wy * dt, b.wz * dt);
    const floor = ground(b.x, b.z) + BALL;
    if (b.y < floor && b.vy < 0 && floor > -5) {
      b.y = floor;
      b.vy *= -0.76;
      b.wx = b.vz / BALL;
      b.wz = -b.vx / BALL;
    }
    if (b.y < -4) play.ball = null;
  }

  function stepPapers(dt: number): number {
    let most = 0;
    pieces.forEach(({ paper: p, seed }, i) => {
      const [k, c] = [1500, 2 * 0.11 * Math.sqrt(1500)];
      const wide = pieces[i].open && pieces[i].act.kind === "home" ? 0.05 : i === hover ? 0.02 : 0;
      p.vx = (p.vx - p.x * k * dt) / (1 + c * dt);
      p.vz = (p.vz - p.z * k * dt) / (1 + c * dt);
      p.vf = (p.vf - (p.f - wide) * k * dt) / (1 + c * dt);
      p.x = clamp(p.x + p.vx * dt, -0.12, 0.12);
      p.z = clamp(p.z + p.vz * dt, -0.12, 0.12);
      p.f = clamp(p.f + p.vf * dt, -0.05, 0.13);
      most = Math.max(most, Math.abs(p.vx) + Math.abs(p.vz) + Math.abs(p.vf));
      papers.set([p.x, p.z, p.f, seed * 6.28], i * 4);
    });
    return most;
  }

  function lidDone(done: "open" | "shut"): void {
    if (done === "shut") {
      fresh();
      reopen = 1.0;
      pieces.forEach((_, i) => rustle(i, 0, 0, 2));
    } else pieces.forEach((_, i) => rustle(i, 0, (rng() - 0.5) * 2, 1.2));
  }
  const send = (way: "open" | "shut") => {
    if (lid.going || (way === "open") === (lid.u === 1)) return;
    [lid.going, lid.t] = [way, 0];
  };

  /** All twelve at once: up into the air before the lid, each with something else in it. */
  function third(): void {
    grand = 1e-6;
    const yaw = about(1, (room?.yaw ?? 0) * 0.35);
    pieces.forEach((_, i) => {
      const [c, r] = [i % COLS, Math.floor(i / COLS)];
      const at = turned(yaw, [(c - 1.5) * 1.17 + (r - 1) * 0.06, 3.05 - r * 1.06 + 0.1 * Math.cos((c - 1.5) * 1.1), -0.5 + r * 0.42]);
      pieces[i].act = { kind: "take", t: 0, at, wait: (c + (2 - r) * 0.8) * 0.075, snap: 1.25 + c * 0.05 - r * 0.03, end: 3.15 + ((i * 7) % MANY) * 0.09 };
    });
  }

  function take(i: number): void {
    const home = homeAt(i);
    pieces[i].act = { kind: "take", t: 0, at: [home[0] * 0.8, home[1] + 1.45, home[2] * 0.45 + 0.55], wait: 0, snap: 0.72, end: 2.5 };
  }

  function stir(): void {
    const i = Math.floor(rng() * MANY);
    if (pieces[i].act.kind !== "home") return;
    pieces[i].act = { kind: "hop" };
    pieces[i].h.forEach((b) => (b.vy = 2.6));
    if (!pieces[i].open) pieces[i].yaw += rng() < 0.5 ? 1.57 : -1.57;
    rustle(i, 0, 0, 4);
  }

  const free = () => held < 0 && !grand && lid.u === 1 && !lid.going;
  const spot = (i: number) => {
    const p = pieces[i];
    const s = SORTS[i];
    const [a, b] = [onBody(p.h[0], [0, s.h / 2, 0]), onBody(p.h[1], [0, s.h / 2, 0])];
    return room ? project(room.view, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2) : { x: 0, y: 0, k: 1 };
  };
  /** The nearest chocolate lying in its cup, for a click on an empty cup or on one that is already in the air. */
  const next = (x: number, y: number) => {
    if (!room) return -1;
    const { view } = room;
    const away = pieces.map((p, i) => {
      const c = project(view, ...homeAt(i));
      return { i, d: Math.hypot(c.x - x, c.y - y) / view.scale, lies: p.act.kind !== "take" && p.act.kind !== "held" };
    });
    if (Math.min(...away.map((a) => a.d)) > 0.9) return -1;
    return away.filter((a) => a.lies).sort((a, b) => a.d - b.d)[0]?.i ?? -1;
  };
  const reach = (x: number, y: number) => (room ? before(room.view, x, y, 1.7) : hand);

  const play: Play = {
    pieces, halves, lid: lidAt, box, papers, fill, threads: threadData, crumbs: crumbData, threadCount: 0, crumbCount: 0, ball: null,
    room(next) {
      const first = !room;
      room = next;
      setPose(box, [0, 0, 0], about(1, next.yaw));
      if (first || !grand) {
        pieces.forEach((p, i) => {
          if (p.act.kind !== "home") return;
          p.h.forEach((b, side) => Object.assign(b, bodyAt(...lying(i, side as 0 | 1))));
        });
      }
      lidPose(lid, next, lidAt);
    },
    step(dt) {
      if (!room) return;
      clock += dt;
      if (opening > 0 && (opening -= dt) <= 0) send("open");
      if (sample > 0 && free() && (sample -= dt) <= 0) take(SAMPLE);
      if (reopen > 0 && (reopen -= dt) <= 0) send("open");
      const done = stepLid(lid, dt);
      if (done) lidDone(done);
      if (grand) {
        grand += dt;
        if (grand > 1 && pieces.every((p) => p.act.kind === "home") && !lid.going && lid.u === 1 && !play.ball) {
          send("shut");
          grand = 0;
        }
      }
      if (clock > nextStir) {
        nextStir = clock + params.every * (0.7 + 0.6 * rng());
        if (free() && hover < 0) stir();
      }
      let most = 0;
      const n = Math.max(1, Math.ceil(dt / 0.006));
      for (let k = 0; k < n; k++) {
        for (let i = 0; i < MANY; i++) most = Math.max(most, stepPiece(i, dt / n));
        most = Math.max(most, stepPapers(dt / n) * 0.02);
        stepBall(dt / n);
        if (stepStrands(strands, halves, dt / n, rng)) most = 1;
      }
      stepCrumbs(crumbs, dt, ground);
      lidPose(lid, room, lidAt);
      play.threadCount = writeStrands(strands, halves, threadData, MOST_THREADS);
      play.crumbCount = writeCrumbs(crumbs, crumbData, MOST_CRUMBS);
      moving = most > 0.004 || (sample > 0 && lid.u === 1) || crumbs.length > 0 || play.ball !== null || !lidRests(lid) || grand > 0;
    },
    busy: () => moving,
    next: () => {
      const waits = [nextStir - clock];
      if (opening > 0) waits.push(opening);
      if (reopen > 0) waits.push(reopen);
      return Math.max(0.05, Math.min(...waits));
    },
    rest(seconds) {
      clock += seconds;
      if (opening > 0) opening = Math.max(1e-4, opening - seconds);
      if (reopen > 0) reopen = Math.max(1e-4, reopen - seconds);
    },
    at(x, y) {
      if (!room || lid.u < 1) return -1;
      let [best, which] = [1, -1];
      pieces.forEach((p, i) => {
        const q = spot(i);
        const r = (p.act.kind === "home" ? 0.5 : 0.62) * q.k;
        const d = Math.hypot(x - q.x, (y - q.y) * 1.12) / r;
        if (d < best) [best, which] = [d, i];
      });
      return which;
    },
    onLid(x, y) {
      if (!room || (room.gone && lid.u === 1)) return false;
      const c = onBody(lidAt, [0, 0.3, 0]);
      const q = project(room.view, ...c);
      return Math.abs(x - q.x) < 2.1 * q.k && Math.abs(y - q.y) < (lid.u > 0.5 ? 0.3 + 1.35 * Math.sin(room.lid.lean) : 1.15) * q.k;
    },
    stroke(p) {
      const from = last ?? p;
      last = { x: p.x, y: p.y };
      if (!room || held >= 0) return false;
      const was = hover;
      hover = free() ? play.at(p.x, p.y) : -1;
      let woke = was !== hover;
      if (hover >= 0 && was !== hover) rustle(hover, clamp(p.vx / 700, -2, 2), clamp(p.vy / 700, -2, 2), 1.6);
      const speed = Math.hypot(p.vx, p.vy);
      if (!free() || speed < 420) return woke;
      // A quick stroke runs over them like over keys.
      const [dx, dy] = [p.x - from.x, p.y - from.y];
      const l2 = dx * dx + dy * dy || 1;
      pieces.forEach((piece, i) => {
        if (piece.act.kind !== "home" || clock - piece.hopped < 0.3) return;
        const q = spot(i);
        const t = clamp(((q.x - from.x) * dx + (q.y - from.y) * dy) / l2, 0, 1);
        if (Math.hypot(from.x + dx * t - q.x, from.y + dy * t - q.y) > 0.46 * q.k) return;
        const v = clamp(speed / 380, 1.8, 4.6);
        piece.act = { kind: "hop" };
        piece.hopped = clock;
        piece.h.forEach((b) => {
          b.vy = v;
          b.vx += clamp(p.vx / 900, -2, 2);
          b.wz -= clamp(p.vx / 260, -7, 7);
          b.wx += clamp(p.vy / 260, -7, 7);
        });
        rustle(i, clamp(p.vx / 300, -4, 4), clamp(p.vy / 300, -4, 4), 4);
        woke = true;
      });
      return woke;
    },
    press(i, x, y) {
      held = i;
      sample = -1;
      hover = -1;
      handTurn = 0;
      last = { x, y };
      const p = pieces[i];
      if (p.open) close(i);
      p.act = { kind: "held" };
      const home = homeAt(i);
      hand = [home[0], home[1] + 0.5, home[2] + 0.1];
      rustle(i, 0, 0, 4);
    },
    drag(x, y) {
      if (held < 0) return;
      handTurn += (x - (last?.x ?? x)) * 0.012;
      last = { x, y };
      // Over the box and before its lid: not over him, not over the words.
      if (room) hand = reach(clamp(x, room.view.cx - 2.7 * room.view.scale, room.view.cx + 2.2 * room.view.scale), y);
      hand = [hand[0], Math.max(0.55, hand[1]), hand[2]];
    },
    release() {
      if (held < 0) return;
      const p = pieces[held];
      if (p.half === "hangs") p.half = "with";
      lay(held);
      held = -1;
    },
    click(x, y) {
      if (!room || grand || lid.going) return false;
      if (lid.u === 0) {
        if (!play.onLid(x, y)) return false;
        reopen = -1;
        send("open");
        return true;
      }
      let i = play.at(x, y);
      if (i < 0 || pieces[i].act.kind === "take") i = next(x, y);
      if (i < 0) {
        if (!play.onLid(x, y)) return false;
        send("shut");
        return true;
      }
      if (++goes % 3 === 0) {
        third();
        return true;
      }
      take(i);
      return true;
    },
    force(what) {
      if (what === "calm") nextStir = clock + 900;
      if (what === "stir") nextStir = clock;
      if (what === "third") goes = 2;
      if (what === "open") {
        [lid.u, lid.going, lid.since] = [1, null, 9];
        opening = sample = -1;
      }
    },
  };
  return play;
}
