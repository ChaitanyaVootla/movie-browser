/**
 * Ink thrown off a letter. Every lobe is a chain of unequal bodies on its own ballistic path: the head outruns the
 * tail, the thread between them thins and snaps, loose ends draw back into drops, drops that meet become one and
 * wobble round. What comes down hits a letter, flattens, runs down the stroke and joins the ink at its foot.
 */
import type { ClimbMap } from "./climb";
import { onHer, type InkRoom } from "./layout";
import type { Pen } from "./pen";
import { clamp01, FOOT, LOGO, mix, smooth, type Vec } from "./space";

const PULL = 820;
/** How hard a thin end draws back into its drop. */
const SKIN = 620;

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** Seconds in the air; negative = still on the letter. */
  age: number;
  /** Height at which it may meet a letter: some fall past the first edge. */
  meet: number;
  /** Swing of its shape: size, seconds since the knock, direction. */
  wob: number;
  wobT: number;
  wx: number;
  wy: number;
  /** Seconds since it hit a letter; -1 = flying. */
  hit: number;
  hx: number;
  hy: number;
  gone: boolean;
}
interface Thread {
  a: Body;
  b: Body;
  rest: number;
  /** Length at which it snaps. */
  most: number;
}

export interface Throw {
  /** Where the ink sits now, feet first. */
  from: readonly Vec[];
  /** The side the blow came from: -1 left, 1 right. The heaviest lobe leaves that way. */
  side: number;
  room: InkRoom;
}
export interface SplashEvents {
  /** Whether the letter is already wet here. */
  wet: (x: number, y: number) => boolean;
  hit: (x: number, y: number, r: number) => void;
  /** It joined the ink at a foot; `share` of all that was thrown. */
  home: (x: number, r: number, share: number) => void;
}
export interface Splash {
  readonly bodies: readonly Body[];
  throwInk: (t: Throw) => void;
  /** A second blow while it flies. */
  jolt: (x: number, y: number) => void;
  step: (dt: number, on: SplashEvents) => boolean;
  draw: (pen: Pen) => void;
}

export function createSplash(map: ClimbMap, random: () => number): Splash {
  let bodies: Body[] = [];
  let threads: Thread[] = [];
  let mass = 1;
  const between = (a: number, b: number) => a + (b - a) * random();
  const inside = (x: number, y: number) => {
    const [i, j] = [Math.round(x), Math.round(y)];
    return i >= 0 && j >= 0 && i < LOGO.w && j < LOGO.h && map.owner[j * LOGO.w + i] >= 0;
  };
  /** Columns with enough letter in them to catch a drop, and the way to the nearest. */
  const catchAt = new Float32Array(LOGO.w).fill(-1);
  {
    const good: number[] = [];
    for (let x = 2; x < LOGO.w - 2; x++) {
      let n = 0;
      for (let y = 34; y < FOOT; y += 2) if (inside(x, y)) n++;
      if (n > 14) good.push(x);
    }
    if (good.length) for (let x = 0; x < LOGO.w; x++) catchAt[x] = good.reduce((b, g) => (Math.abs(g - x) < Math.abs(b - x) ? g : b));
  }

  const body = (x: number, y: number, vx: number, vy: number, r: number, wait: number): Body => {
    const b: Body = { x, y, vx, vy, r, age: -wait, meet: between(8, 74), wob: 0, wobT: 0, wx: 1, wy: 0, hit: -1, hx: 0, hy: 0, gone: false };
    bodies.push(b);
    return b;
  };
  const tie = (a: Body, b: Body) => threads.push({ a, b, rest: (a.r + b.r) * 0.7, most: 13 + (a.r + b.r) * between(1.8, 5.2) });
  const knock = (b: Body, size: number, dx: number, dy: number) => {
    const l = Math.hypot(dx, dy) || 1;
    b.wob = Math.min(0.62, b.wob * Math.exp(-b.wobT * 2.4) + size);
    b.wobT = 0;
    b.wx = dx / l;
    b.wy = dy / l;
  };

  /** Turns a wish (vx, vy) into a throw that stays in the picture, off her, and comes down on the title. */
  function tame(room: InkRoom, p: Vec, vx: number, vy: number, r: number): Vec {
    const ceiling = room.view.y0 + 12 + r;
    const up = Math.min(-vy, Math.sqrt(2 * PULL * Math.max(20, p.y - ceiling)));
    let v = { x: vx, y: -up };
    const air = (2 * up) / PULL;
    const land = p.x + v.x * air * 0.86;
    const edge = Math.max(8, Math.min(LOGO.w - 8, land));
    if (edge !== land) v.x = (edge - p.x) / (air * 0.86);
    for (let k = 0; k < 14; k++) {
      let free = true;
      for (let t = 0.06; t < air && free; t += 0.06) free = !onHer(room, p.x + v.x * t, p.y + v.y * t + 0.5 * PULL * t * t - r);
      if (free) break;
      v = { x: v.x * 0.96, y: v.y * 0.9 };
    }
    return v;
  }

  /** One lobe: a ragged head of a few bodies, then a thread down to the letter. */
  function lobe(t: Throw, root: Vec, vx: number, vy: number, head: number, tail: number, wait: number): void {
    const v = tame(t.room, root, vx, vy, head);
    let last: Body | null = null;
    const heads = head > 7 ? 3 : head > 4.5 ? 2 : 1;
    const n = heads + tail;
    // The tail starts along one line and bends evenly: a thread curves, it has no joints.
    const end = t.from[Math.floor(random() * t.from.length)];
    const [ex, ey] = [root.x + Math.max(-22, Math.min(22, end.x - root.x)), root.y + Math.max(-16, Math.min(24, end.y - root.y))];
    const bend = between(28, 70) * (random() < 0.5 ? -1 : 1);
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      const loose = i < heads;
      // The tail leaves slower, so the lobe draws out while it flies; the last of it hardly gets off the letter.
      const k = i < heads ? 1 - i * 0.035 : 0.95 - 0.62 * ((i - heads + 1) / tail) ** 1.5;
      const r = i < heads ? head * [0.92, 0.7, 0.55][i] : head * (0.15 + 0.34 * random() ** 1.6 + 0.12 * s);
      const b = body(mix(root.x, ex, s) + between(-3, 3) * (loose ? 1.6 : 0.4), mix(root.y, ey, s) + between(-3, 3) * (loose ? 1.6 : 0.4), v.x * k + bend * s * (1 - s) * 2 + between(-25, 25) * (loose ? 1 : 0.16), v.y * k + between(-25, 25) * (loose ? 1 : 0.2), Math.max(1, r), wait);
      if (i < heads) knock(b, between(0.2, 0.42), v.x, v.y);
      if (last) tie(last, b);
      last = b;
    }
  }

  function snap(l: Thread): void {
    const { a, b } = l;
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    knock(a, 0.24, dx, dy);
    knock(b, 0.24, dx, dy);
    const r = Math.min(a.r, b.r) * between(0.3, 0.62);
    // The middle of the thread stays behind as a drop of its own.
    if (r > 0.75 && bodies.length < 150) {
      const s = between(0.35, 0.65);
      const c = body(a.x + dx * s, a.y + dy * s, mix(a.vx, b.vx, s), mix(a.vy, b.vy, s), r, 0);
      c.age = Math.max(a.age, b.age);
    }
  }

  function join(a: Body, b: Body): void {
    const [ma, mb] = [a.r ** 3, b.r ** 3];
    const s = mb / (ma + mb);
    knock(a, 0.5 * Math.min(1, b.r / a.r), b.x - a.x, b.y - a.y);
    a.x = mix(a.x, b.x, s);
    a.y = mix(a.y, b.y, s);
    a.vx = mix(a.vx, b.vx, s);
    a.vy = mix(a.vy, b.vy, s);
    a.r = Math.cbrt(ma + mb);
    b.gone = true;
    for (const l of threads) {
      if (l.a === b) l.a = a;
      if (l.b === b) l.b = a;
    }
    threads = threads.filter((l) => l.a !== l.b);
  }

  /** Down the letter: along the stroke, sideways where it leans, off it where it ends. */
  function run(b: Body, dt: number, on: SplashEvents): void {
    b.hit += dt;
    if (b.hit < 0.07) return;
    b.vy = Math.min(150 + b.r * 22, b.vy + 620 * dt);
    const y = b.y + b.vy * dt;
    if (on.wet(b.x, y) || y > FOOT - 4) {
      b.gone = true;
      on.home(b.x, b.r, b.r ** 3 / mass);
      return;
    }
    if (inside(b.x, y + 1)) b.y = y;
    else {
      let to = 0;
      for (let d = 1; d < 9 && !to; d++) to = inside(b.x + d, y + 2) ? d : inside(b.x - d, y + 2) ? -d : 0;
      if (to) {
        b.x += Math.sign(to) * Math.min(Math.abs(to), 170 * dt);
        b.y += b.vy * dt * 0.45;
      } else {
        // The stroke ends here: it drips on.
        b.hit = -1;
        b.meet = y + 14;
        b.vx = 0;
        b.vy = 70;
        b.y = y + 2;
      }
    }
  }

  function advance(dt: number, on: SplashEvents): void {
    for (const l of threads) {
      const { a, b } = l;
      if (a.age < 0 || b.age < 0) continue;
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const d = Math.hypot(dx, dy) || 1e-3;
      const [ux, uy] = [dx / d, dy / d];
      const closing = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      const pull = d > l.rest ? 1 : d / l.rest;
      for (const [q, w] of [[a, 1], [b, -1]] as const) {
        const f = w * ((SKIN / q.r) * pull + Math.min(0, closing) * 2.2) * dt;
        q.vx += ux * f;
        q.vy += uy * f;
      }
    }
    for (const b of bodies) {
      b.age += dt;
      if (b.age < 0) continue;
      b.wobT += dt;
      if (b.hit >= 0) {
        run(b, dt, on);
        continue;
      }
      const slow = Math.exp(-dt * (b.r < 2.2 ? 0.9 : 0.12));
      b.vx *= slow;
      b.vy = b.vy * slow + PULL * dt;
      if (b.vy > 0 && b.age > 0.3) {
        const x = Math.max(0, Math.min(LOGO.w - 1, Math.round(b.x)));
        const to = catchAt[x] < 0 ? b.x : catchAt[x];
        b.vx += Math.max(-320, Math.min(320, (to - b.x) * 22 - b.vx * 1.6)) * dt;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.vy > 40 && b.age > 0.3 && b.y > b.meet && b.y < FOOT - 6 && inside(b.x, b.y)) {
        b.hit = 0;
        b.hx = b.x;
        b.hy = b.y;
        on.hit(b.x, b.y, b.r);
        b.vx = 0;
        b.vy = 24;
      } else if (b.vy > 0 && b.y > FOOT - 4 && (inside(b.x, b.y) || b.y > FOOT + 16)) {
        b.gone = true;
        on.home(b.x, b.r, b.r ** 3 / mass);
      }
    }
    threads = threads.filter((l) => {
      if (l.a.gone || l.b.gone || l.a.hit >= 0 || l.b.hit >= 0) return false;
      const d = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y);
      if (d < l.most) return true;
      snap(l);
      return false;
    });
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      if (a.gone || a.hit >= 0 || a.age < 0.24) continue;
      for (let j = 0; j < bodies.length; j++) {
        const b = bodies[j];
        if (i === j || b.gone || b.hit >= 0 || b.age < 0.24 || b.r > a.r) continue;
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        // Bodies of one lobe stay lumpy for a while before they close up.
        const reach = (a.r * 0.62 + b.r * 0.3) * smooth(0.3, 1.15, a.age);
        if (dx * dx + dy * dy < reach * reach && (b.vx - a.vx) * dx + (b.vy - a.vy) * dy <= 0) join(a, b);
      }
    }
    if (bodies.some((b) => b.gone)) bodies = bodies.filter((b) => !b.gone);
  }

  return {
    get bodies() {
      return bodies;
    },
    throwInk: (t) => {
      if (!t.from.length) return;
      const big = t.room.phone ? 1.18 : 1;
      const root = (s: number) => t.from[Math.min(t.from.length - 1, Math.floor(s * t.from.length))];
      const { side } = t;
      // One heavy lobe leaves sideways, one goes nearly straight up, one low the other way; no two alike.
      lobe(t, root(0.35), side * between(165, 215), -between(520, 570), between(10.5, 12.5) * big, 10, 0);
      lobe(t, root(0.7), side * between(30, 80), -between(570, 620), between(7, 8.6) * big, 9, 0.03);
      lobe(t, root(0.12), -side * between(70, 120), -between(400, 470), between(5.4, 6.8) * big, 8, 0.045);
      lobe(t, root(0.55), side * between(255, 330), -between(400, 460), between(4.2, 5.4) * big, 8, 0.015);
      lobe(t, root(0.9), side * between(95, 140), -between(470, 520), between(3.2, 4.4) * big, 6, 0.06);
      lobe(t, root(0.25), -side * between(10, 50), -between(540, 600), between(3, 4) * big, 6, 0.02);
      const fine = t.room.phone ? 14 : 24;
      for (let i = 0; i < fine; i++) {
        const p = root(random());
        const fast = between(0.62, 1.12);
        const v = tame(t.room, p, (side * between(-40, 330) + between(-50, 50)) * fast, -590 * fast, 2);
        body(p.x, p.y, v.x, v.y, (0.95 + 1.7 * random() ** 2.4) * big, random() * 0.07);
      }
      mass = bodies.reduce((s, b) => s + b.r ** 3, 0) || 1;
    },
    jolt: (x, y) => {
      for (const b of bodies) {
        if (b.age < 0 || b.hit >= 0) continue;
        const [dx, dy] = [b.x - x, b.y - y];
        const l = Math.hypot(dx, dy) || 1;
        const push = (260 * Math.exp(-l / 80)) / Math.max(1, b.r / 5);
        b.vx += (dx / l) * push;
        b.vy += (dy / l) * push - push * 0.5;
        knock(b, 0.3, dx, dy);
      }
    },
    step: (dt, on) => {
      if (!bodies.length) return false;
      const n = Math.max(1, Math.ceil(dt / 0.012));
      for (let i = 0; i < n; i++) advance(dt / n, on);
      if (!bodies.length) threads = [];
      return true;
    },
    draw: (pen) => {
      const tied = new Set<Body>();
      // Neighbours along a thread, for its curve.
      const before = new Map<Body, Body>();
      const after = new Map<Body, Body>();
      for (const { a, b } of threads) {
        after.set(a, b);
        before.set(b, a);
      }
      for (const { a, b, rest, most } of threads) {
        if (a.age < 0 || b.age < 0) continue;
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        const thin = Math.sqrt(Math.min(1, rest / Math.max(d, 1e-3)));
        const neck = Math.min(a.r, b.r) * thin * mix(0.95, 0.24, smooth(0.45, 1, d / most));
        const [p, q] = [before.get(a) ?? a, after.get(b) ?? b];
        const x = (a.x + b.x) * 0.5625 - (p.x + q.x) * 0.0625;
        const y = (a.y + b.y) * 0.5625 - (p.y + q.y) * 0.0625;
        const [ra, rb] = [a.r * mix(0.72, 1, thin), b.r * mix(0.72, 1, thin)];
        pen.seg(a.x, a.y, ra, x, y, neck);
        pen.seg(x, y, neck, b.x, b.y, rb);
        tied.add(a).add(b);
      }
      for (const b of bodies) {
        if (b.age < 0) continue;
        if (b.hit >= 0) {
          // It spreads where it struck, gathers and runs, leaving a thin wet track that follows it down.
          // A small one has no weight to spread with.
          const flat = (1 - smooth(0.05, 0.2, b.hit)) * smooth(1.6, 5, b.r);
          const w = b.r * 0.95 * flat * smooth(-0.05, 0.05, b.hit);
          const h = b.r * mix(0.82, 0.62, flat);
          pen.seg(b.x - w, b.y, h, b.x + w, b.y + 0.1, h);
          const track = Math.min(b.y - b.hy, 14 + b.r * 4);
          if (track > 2) pen.seg(mix(b.x, b.hx, clamp01(track / 50)), b.y - track, b.r * 0.1, b.x, b.y, b.r * 0.5);
          continue;
        }
        const end = b.y > FOOT ? 1 - smooth(FOOT, FOOT + 16, b.y) : 1;
        const r = b.r * end * Math.min(1, 0.4 + b.age * 9);
        if (r < 0.3) continue;
        if (b.r < 3 && !tied.has(b)) {
          pen.bead(b.x, b.y, r, b.vx, b.vy, 1 + Math.min(0.9, Math.hypot(b.vx, b.vy) / 620));
          continue;
        }
        // Drawn out, then flattened, then round.
        const swing = b.wob * Math.exp(-b.wobT * 2.4) * Math.cos(b.wobT * 64 * b.r ** -0.75);
        const [ux, uy] = swing >= 0 ? [b.wx, b.wy] : [-b.wy, b.wx];
        const e = Math.abs(swing) * r + 0.1;
        const q = r * (1 - Math.abs(swing) * 0.42);
        pen.seg(b.x - ux * e, b.y - uy * e, q, b.x + ux * e, b.y + uy * e, q * (1 - Math.abs(swing) * 0.3));
      }
    },
  };
}
