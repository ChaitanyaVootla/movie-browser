/** Death Note: an old black notebook with the title chalked on its cover, an apple for a weight, and nobody who writes in it. */
import { add, CORNER, dot, tube, unit, cross, type Mesh, type Vec3 } from "../kit/mesh/mesh";
import type { MeshPlay, MeshSpec, Tools } from "../kit/mesh/run-mesh";
import { BIT as BIT_SIZE } from "../kit/mesh/mesh-stage";
import type { Go } from "../kit/surface";
import { apple, by, matrix, rolled, skinAt, aim, STEM, turned } from "./apple";
import { fall, Flock, Lift, Roll, WIDE_OPEN, type Mote } from "./motion";
import { FLAT, Leaves, still, type Bend } from "./pages";
import { write, writing } from "./pen";
import { BOARD, seatOf, shadeOf, SUN, under, world, seen, type Seat } from "./seat";
import { BIT, ROOM, SKIN, UNIFORMS } from "./shaders";

const [WHOLE, BITTEN, INKED] = [1, 2, 3];
const NONE = Array.from({ length: 16 }, () => 0);
const SAME = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const WRITING = writing();
const START = seatOf({ width: 1440, height: 540, phone: false, ink: { left: 48, top: 165, width: 500, height: 137 } });

function body(seat: Seat): { mesh: Mesh; leaves: Leaves; first: number } {
  const mesh: Mesh = { points: [], order: [] };
  still(mesh, seat);
  write(mesh, seat, INKED, WRITING);
  for (const bone of [WHOLE, BITTEN]) {
    apple(mesh, bone, bone === BITTEN, bone === BITTEN ? 120 : 60, 40);
    const path: Vec3[] = Array.from({ length: 9 }, (_, i) => [0.02 + 0.13 * (i / 8) ** 2, 0.5 + 0.075 * i, 0.03 * Math.sin(i * 0.5)]);
    tube(mesh, path, { r: (_, t) => 0.034 + 0.03 * Math.max(0, t - 0.72) * 3 - 0.008 * Math.sin(t * 5), look: () => [STEM, 0], around: 9, bone });
  }
  const leaves = new Leaves(seat);
  const first = mesh.points.length / CORNER;
  leaves.order(mesh.order, first);
  return { mesh, leaves, first };
}

/** The stem goes up and to the right, the side that is bitten looks at us. */
const STEM_AT = unit([0.5, -0.66, 0.56]);
const REST = (() => {
  const front = unit(add([-0.2, 0.05, 1], STEM_AT, -dot([-0.2, 0.05, 1], STEM_AT)));
  const side = cross(STEM_AT, front);
  // Rows: what of its own axes goes to right, down, near.
  return [0, 1, 2].map((i) => [side[i], STEM_AT[i], front[i]]) as unknown as readonly [Vec3, Vec3, Vec3];
})();
const times = (a: readonly [Vec3, Vec3, Vec3], b: readonly [Vec3, Vec3, Vec3]) =>
  a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j])) as unknown as readonly [Vec3, Vec3, Vec3];
const HULL = Array.from({ length: 24 * 13 }, (_, i): Vec3 => {
  const [round, down] = [((i % 24) / 24) * Math.PI * 2, (Math.floor(i / 24) / 12) * Math.PI];
  const [d, r] = [aim(round, down), skinAt(round, down)];
  return [d[0] * r, d[1] * r, d[2] * r];
});

function play({ scene: s, time, rng }: Tools): MeshPlay {
  const seat = seatOf(s);
  const { k, n, x, y, wide, long, thick } = seat;
  const { mesh, leaves, first } = body(seat);
  const points = new Float32Array((first + leaves.corners) * CORNER);
  points.set(mesh.points);
  const r = (s.phone ? 60 : 55) * k;
  // On a phone the page ends with the book: the apple stays on it.
  const home = { a: wide - r * (s.phone ? 1.02 : 0.38), b: r * (s.phone ? 0.35 : 1.2) };
  const sky: Vec3 = unit([0.1, -0.94, 0.3]);
  const lift = new Lift();
  const flock = new Flock();
  const roll = new Roll(k, s.height * 0.75 + 2 * r);
  /** The board's turn is told by the clock; `slow` is how it trails. */
  const gape = { open: 0, slow: 0 };
  const pen = { to: 0, beat: 0, much: 0 };
  const hand = { since: 9, goal: 0 };
  let [lamp, flutter, bitten, pin, flow, showing] = [1, 0, false, 1, 0, false];
  let motes: Mote[] = [];
  let fresh = true;

  const cover = (): Bend => ({ open: 0.006 + gape.open, lag: gape.slow, lift: 0.045 + lift.x, pin, twist: 0 });
  const redraw = () => {
    const pinned = cover();
    leaves.write(points, first, pinned, flock.bends(gape.open > 0.5 ? 0 : lift.x, pin, flutter, gape.open));
    fresh = true;
  };
  redraw();

  const pose = () => {
    const spun = times(REST, turned([0, 1, 0], roll.turn));
    const way = add([x[0] * roll.a, x[1] * roll.a, x[2] * roll.a], y, roll.b);
    const tumble = roll.up / (520 * k);
    const m = times(turned(unit([0.5, 0.2, 0.84]), tumble * 3.1), times(rolled(way, n, r), spun));
    let low = 0;
    for (const p of HULL) low = Math.min(low, dot(by(m, p), n));
    // It sits on the board, which gives a little.
    const at = add(world(seat, home.a + roll.a, home.b + roll.b, thick + BOARD * k - low * r - 1.2 * k), sky, roll.up);
    const axes = [0, 1, 2].map((j) => [m[0][j], m[1][j], m[2][j]]) as unknown as readonly [Vec3, Vec3, Vec3];
    return { at, axes };
  };

  const puff = (many: number, much: number) => {
    for (let i = 0; i < many; i++) {
      const foot = rng() < 0.3;
      const [a, b] = foot ? [wide * (0.2 + 0.8 * rng()), 0.72 * long] : [wide + 3 * k, long * (0.02 + 0.68 * rng())];
      const p = world(seat, a, b, thick * (0.3 + 0.7 * rng()));
      const out = (90 + 420 * rng() ** 2) * k * much;
      const breath = i % 4 === 0;
      const v = add(add([0, 0, 0], x, foot ? (rng() - 0.5) * out : out * (breath ? 0.45 : 1)), n, (rng() - 0.25) * 170 * k * much);
      motes.push({ at: [p[0], p[1], p[2]], v: [v[0], v[1] + (rng() - 0.6) * 90 * k, v[2]], size: breath ? (24 + 30 * rng()) * k : (0.8 + 1.5 * rng() ** 2) * Math.max(0.8, k), age: -rng() * 0.05, life: breath ? 1.1 + rng() * 0.7 : 0.7 + 1.5 * rng(), kind: breath ? 1 : 0, tint: rng() });
    }
    motes = motes.slice(-250);
  };

  const mine = (from: number, run: (t: number) => void) => (t: number) => {
    if (flow === from) run(t);
  };
  const swing = (from: number, to: number, seconds: number, shape: (t: number) => number, delay: number, own: number) => {
    let last = from;
    let at = 0;
    time.over(seconds, mine(own, (t) => {
      gape.open = from + (to - from) * shape(t);
      const dt = Math.max(1e-3, (t - at) * seconds);
      gape.slow = t < 1 ? Math.max(-0.9, Math.min(0.9, (-(gape.open - last) / dt) * 0.055)) : 0;
      [last, at] = [gape.open, t];
    }), delay);
  };
  const race = (many: number, from: number, step: number, way: 1 | -1 = 1) => {
    for (let i = 0; i < many; i++) flock.send(way, 0.36 + 0.1 * rng() + (i > many - 3 ? 0.16 * (i - many + 3) : 0), from + i * step * (0.8 + 0.4 * rng()) + (i > many - 3 ? 0.07 * (i - many + 3) ** 2 : 0));
  };
  const pulse = (at: number, much: number, own: number) =>
    time.over(1.05, mine(own, (t) => {
      pen.beat = 0.02 + t * 1.05;
      pen.much = much * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.7;
      lamp = 1 - much * 0.52 * Math.exp(-(((t - 0.22) / 0.13) ** 2)) - much * 0.3 * Math.exp(-(((t - 0.52) / 0.12) ** 2));
      if (t === 1) [pen.beat, pen.much, lamp] = [0, 0, 1];
    }), at);

  /** Up with the board, the leaves race, something writes, a heart beats, and it shuts. */
  const openIt = (all: boolean) => {
    const own = ++flow;
    showing = true;
    lift.goal = 0;
    pen.to = 0;
    [pen.much, lamp] = [0, 1];
    flock.drop();
    pin = 0;
    roll.toss();
    swing(gape.open, WIDE_OPEN, all ? 0.46 : 0.54, (t) => 1 - (1 - t) ** 2.4 * (1 + 1.2 * t), 0.05, own);
    puff(16, 0.5);
    race(all ? 26 : 14, 0.16, all ? 0.055 : 0.066);
    const wrote = all ? 1.95 : 1.42;
    const took = all ? 2.7 : 1.5;
    const upTo = all ? 1 : WRITING.firstRows;
    time.over(took, mine(own, (t) => (pen.to = upTo * t)), wrote);
    pulse(wrote + took * (all ? 0.42 : 0.9), all ? 0.8 : 0.6, own);
    if (all) {
      pulse(wrote + took * 0.42 + 1.1, 0.95, own);
      pulse(wrote + took * 0.42 + 2.2, 1.25, own);
    }
    const shut = wrote + took + (all ? 0.95 : 0.7);
    time.over(0, mine(own, () => {
      for (let i = 0; i < 5; i++) flock.send(-1, 0.3 + 0.03 * i, i * 0.035);
    }), shut - 0.2);
    swing(WIDE_OPEN, 0, 0.36, (t) => t ** 1.9, shut, own);
    time.over(0, mine(own, () => {
      showing = false;
      flock.drop();
      pen.to = 0;
      [pen.beat, pen.much, lamp] = [0, 0, 1];
      lift.v = 1.5;
      puff(all ? 120 : 80, all ? 1.25 : 1);
      time.over(0.5, mine(own, (t) => (lamp = 1 - 0.32 * (1 - t) ** 2 * (t < 1 ? 1 : 0))));
      bitten = false;
      time.after(0.12, () => roll.letGo());
    }), shut + 0.37);
  };

  const bite = () => {
    const { at } = pose();
    if (roll.up > 0) return;
    bitten = true;
    roll.turn = 0;
    roll.push(90 * k, 60 * k);
    const from = add(add(at, [-0.12, -0.2, 0.95], r), sky, 0);
    for (let i = 0; i < 26; i++) {
      const crumb = i < 7;
      const v: [number, number, number] = [(-60 - 330 * rng()) * k + (rng() - 0.3) * 330 * k, (-130 - 330 * rng()) * k, (60 + 260 * rng()) * k];
      motes.push({ at: [from[0] + (rng() - 0.5) * r * 0.5, from[1] + (rng() - 0.5) * r * 0.5, from[2]], v, size: (crumb ? 2.2 + 2.4 * rng() : 0.8 + 1.7 * rng() ** 2) * k, age: -rng() * 0.05, life: 0.7 + 0.5 * rng(), kind: crumb ? 3 : 2, tint: rng() });
    }
    // Later it turns its whole side to us again.
    const own = flow;
    time.over(2.6, mine(own, (t) => {
      if (roll.up > 0 || !bitten && t < 0.45) return;
      roll.turn = -Math.PI * 2 * t * t * (3 - 2 * t);
      if (t > 0.5) bitten = false;
      if (t === 1) roll.turn = 0;
    }), 9);
  };
  /** Leaves the open book another gust. */
  const blow = () => {
    race(7, 0, 0.06);
    pen.to = Math.max(0, pen.to - 0.12);
  };
  const near = (px: number, py: number) => {
    const { at } = pose();
    const [ax, ay] = seen(seat.eye, at);
    return Math.hypot(px - ax, py - ay) / r;
  };

  return {
    click(go: Go, px, py) {
      if (showing) blow();
      else if (near(px, py) < 1.25 || (go === 2 && !bitten)) bite();
      else openIt(go === 3);
    },
    stroke({ from, to, speed }) {
      const way: Vec3 = [to.x - from.x, to.y - from.y, 0];
      const fast = Math.min(1, speed / 2200);
      if (roll.up === 0 && near(to.x, to.y) < 1.35) roll.push(Math.max(-900, Math.min(900, dot(way, x) * 11)) * k, Math.max(-900, Math.min(900, dot(way, y) * 11)) * k);
      const [a, b] = under(seat, to.x, to.y, thick);
      if (a > -40 * k && a < wide + 120 * k && b > -60 * k && b < long) {
        if (showing) {
          if (fast > 0.5 && flock.turned % 3 === 0) flock.send(way[0] > 0 ? -1 : 1, 0.42);
          else if (fast > 0.3) flock.turned++;
        } else {
          lift.v += fast * fast * 1.15 * (0.5 + 0.5 * Math.max(0, a / wide));
          flutter = Math.min(1, flutter + fast * 0.3);
        }
      }
    },
    pointer(p) {
      if (showing) return false;
      const [a, b] = under(seat, p.x, p.y, thick);
      const by = Math.exp(-(((a - wide) / (95 * k)) ** 2)) * (b > 90 * k && b < long ? 1 : 0);
      hand.since = 0;
      hand.goal = 0.4 * by;
      // The hand that goes over the apple takes it along a little.
      const quick = Math.hypot(p.vx, p.vy);
      const nudge = quick > 140 && roll.up === 0 && near(p.x, p.y) < 1.05;
      if (nudge) {
        const much = Math.min(1, 620 / quick) * k;
        const go: Vec3 = [p.vx * much, p.vy * much, 0];
        roll.push((dot(go, x) - roll.va) * 0.45, (dot(go, y) - roll.vb) * 0.45);
      }
      return nudge || by > 0.05 || lift.x > 0;
    },
    alone(turn) {
      if (showing) return;
      // A cold draught gets under the board.
      const own = flow;
      time.over(2.9, mine(own, (t) => {
        if (hand.since < 1.5) return;
        lift.goal = t < 1 ? (turn % 2 ? 0.3 : 0.24) * Math.sin(Math.PI * t) ** 1.4 * (1 + 0.16 * Math.sin(t * 17)) : 0;
        flutter = Math.sin(Math.PI * t);
      }));
      time.over(1.5, mine(own, (t) => (lamp = 1 - 0.12 * Math.sin(Math.PI * t) ** 2 * Math.sin(t * 9) ** 2)), 0.7);
    },
    step(dt) {
      hand.since += dt;
      if (!showing && hand.since < 2.4) lift.goal = hand.goal;
      else if (hand.since < 2.4 + 2 * dt) lift.goal = 0;
      if (hand.since < 0.4 && hand.goal > 0.05) flutter = Math.min(1, flutter + dt * 2);
      flutter = flutter > 0.01 ? flutter * Math.exp(-dt * 1.6) : 0;
      const lifted = lift.step(dt);
      if (lift.hit > 0.8) puff(Math.min(40, Math.round(lift.hit * 13)), Math.min(0.9, lift.hit * 0.3));
      const flying = flock.step(dt);
      const rolling = roll.step(dt);
      if (roll.hit > 300 * k) {
        puff(18, 0.5);
        lift.v += 0.25;
      }
      const back = roll.up === 0 && !roll.held ? 1 : 0;
      pin = showing ? 0 : pin + (back - pin) * (1 - Math.exp(-dt * 12));
      const before = motes.length;
      motes = fall(motes, dt, [0, 0.93, 0.36], k);
      if (lifted || flying || showing || pin < 0.999) redraw();
      return lifted || flying || rolling || before > 0 || showing || roll.up > 0 || pin < 0.99 || hand.since < 2.5;
    },
    points() {
      const now = fresh ? points : null;
      fresh = false;
      return now;
    },
    bones() {
      const { at, axes } = pose();
      const m = matrix(axes, r, at);
      const away = roll.held && roll.vu === 0;
      return [...SAME, ...(away || bitten ? NONE : m), ...(away || !bitten ? NONE : m), ...(pen.to > 0 ? SAME : NONE), ...SAME, ...SAME];
    },
    values() {
      const { at, axes } = pose();
      return {
        uO: [...seat.o, k], uX: x, uY: y, uN: n, uBook: [wide, long, thick, gape.open], uTitle: seat.title,
        uApple: [...at, r], uAx: axes[0], uAy: axes[1], uAz: axes[2], uPen: pen.to > 0 ? pen.to * 1.002 : -1, uLamp: [lamp, pen.beat, pen.much],
      };
    },
    shade: () => shadeOf(seat, s.height),
    bits(out) {
      const seenNow = motes.filter((m) => m.age >= 0).slice(-250);
      seenNow.forEach((m, i) => {
        const t = m.age / m.life;
        const much = m.kind === 1 ? 0.34 * Math.min(1, t * 9) * (1 - t) ** 1.5 : m.kind === 0 ? 0.95 * (1 - t) : Math.min(1, (1 - t) * 4);
        const spin = m.kind === 3 ? m.age * 9 : 0;
        out.set([m.at[0], m.at[1], m.at[2], m.size, spin, spin * 0.7 + m.tint, spin * 0.4, m.kind, m.tint, much], i * BIT_SIZE);
      });
      return seenNow.length;
    },
    middle: () => {
      const [mx, my] = seen(seat.eye, world(seat, wide * 0.72, long * 0.16, thick));
      return { x: mx, y: my };
    },
  };
}

export const BLACK_NOTEBOOK: MeshSpec = {
  id: "black-notebook",
  picture: "msyFkFfEMuHpKvq7cf4NnyugbXP",
  people: [[0.25, 1], [0.27, 0.62], [0.32, 0.5], [0.28, 0.42], [0.26, 0.2], [0.33, 0.04], [0.42, 0.04], [0.5, 0.2], [0.49, 0.45], [0.46, 0.55], [0.53, 0.68], [0.6, 1]],
  alone: [0.4, 21, 32],
  room: ROOM,
  skin: SKIN,
  bit: BIT,
  uniforms: UNIFORMS,
  sun: SUN,
  mesh() {
    const { mesh, leaves, first } = body(START);
    const all = new Float32Array((first + leaves.corners) * CORNER);
    all.set(mesh.points);
    leaves.write(all, first, FLAT, Array.from({ length: 8 }, () => null));
    return { points: Array.from(all), order: mesh.order };
  },
  play,
};
