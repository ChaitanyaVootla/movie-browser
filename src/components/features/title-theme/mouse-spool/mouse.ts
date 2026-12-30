/**
 * What the mouse is up to: little scripts, one move after the other, with stillness between them. A script asks for a move
 * (or a time to wait) and goes on when that is done; anything that alarms the mouse puts another script in its place. Pure.
 */
import { clamp } from "../kit";
import { climbOut, dive, duck, peek, putBehind } from "./edge";
import type { Floor } from "./ground";
import { arrive, bound, freeze, glance, jump, settle, turnTo, walk } from "./moves";
import { FREEZE, HUNCH, STAND, STRETCH } from "./posture";
import { begin, CH, flick, stirs, type Move, type Rig } from "./rig";
import { standOf } from "./score";

export type Beat = Move | number;
export type Script = Generator<Beat, void, void>;
export interface Mouse {
  rig: Rig;
  floor: Floor;
  rnd: () => number;
  /** Behind the letters: only what it lifts over the edge is seen. */
  hidden: boolean;
  script: Script | null;
  /** Seconds it still waits. */
  wait: number;
  /** What to do next, as soon as its feet are under it. */
  next: Script | null;
}
export const createMouse = (rig: Rig, floor: Floor, rnd: () => number): Mouse => ({ rig, floor, rnd, hidden: true, script: null, wait: 0, next: null });
/** In the air or half over the edge nothing can be put off. */
const COMMITTED = new Set(["bound", "jump", "climb", "dive", "duck", "turn"]);

export function tell(m: Mouse, s: Script): void {
  if (m.rig.move && COMMITTED.has(m.rig.move.name)) m.next = s;
  else {
    m.next = null;
    m.script = s;
    m.wait = 0;
    m.rig.move = null;
  }
}
/** Before each step of the rig: finds the next move when there is none. */
export function think(m: Mouse, dt: number): void {
  const { rig } = m;
  if (rig.move) return;
  if (m.next) {
    m.script = m.next;
    m.next = null;
    m.wait = 0;
  }
  if (m.wait > 0) {
    m.wait -= dt;
    return;
  }
  for (let i = 0; i < 12 && m.script; i++) {
    const { value, done } = m.script.next();
    if (done) {
      m.script = null;
      return;
    }
    if (typeof value === "number") {
      if (value <= 0) continue;
      m.wait = value;
      return;
    }
    if (value) {
      begin(rig, value);
      return;
    }
  }
}
export const busy = (m: Mouse): boolean => stirs(m.rig) || !!m.next;

const between = (m: Mouse, a: number, b: number): number => a + (b - a) * m.rnd();
export const facing = (m: Mouse): 1 | -1 => (Math.cos(m.rig.v[CH.yp]) >= 0 ? 1 : -1);
export const headX = (m: Mouse): number => m.rig.v[CH.cx] + (m.rig.v[CH.cx] - m.rig.v[CH.px]) * 0.8;
const yawFor = (way: number): number => (way > 0 ? -0.14 : -Math.PI + 0.14);

/** Still, but alive: the nose works in short fits, an ear turns, the head jerks to somewhere else. */
export function* hold(m: Mouse, seconds: number, calm = 0.5): Script {
  let left = seconds;
  while (left > 0.02) {
    const pause = Math.min(left, between(m, 0.22, 0.75));
    yield pause;
    left -= pause;
    if (left < 0.2) return;
    const what = m.rnd();
    if (what < 0.42) m.rig.sniffs = between(m, 0.35, 0.9);
    else if (what < 0.6) flick(m.rig, m.rnd() < 0.5 ? 0 : 1, between(m, 6, 11));
    else if (what > calm + 0.25) {
      const look = between(m, -0.55, 0.3) * facing(m);
      yield glance(m.rig, m.floor, look, between(m, -0.08, 0.2), between(m, -0.12, 0.12));
      left -= 0.14;
    }
  }
}
export function* turn(m: Mouse, way: number, quick = 1): Script {
  if (facing(m) !== way || Math.abs(m.rig.v[CH.yp] - yawFor(way)) > 0.7) yield turnTo(m.rig, m.floor, yawFor(way), quick);
}
/** Hind feet near `x` with something under the front ones too, when it looks `way`. */
export function footing(f: Floor, u: number, x: number, way: number): number {
  let [best, cost] = [x, Infinity];
  for (let d = -16; d <= 16; d++) {
    const at = x + d * u;
    const front = at + way * 19 * u;
    const c = Math.abs(d) * 0.35 + Math.abs(f.hold(at)[0] - at) / u + (Math.abs(f.hold(front, -way)[0] - front) / u) * 0.6;
    if (c < cost - 1e-6) [best, cost] = [at, c];
  }
  return clamp(best, f.left + (way > 0 ? 8 : 24) * u, f.right - (way > 0 ? 24 : 8) * u);
}
interface Way {
  fast?: boolean;
  /** It knows what it wants: shorter stops. */
  keen?: boolean;
  /** Stretched out and slow for the last of it. */
  wary?: boolean;
}
/** How a mouse gets anywhere: a burst, a dead stop, a look; a step or two at the end. `to` = where its hind feet should be. */
export function* go(m: Mouse, to: number, o: Way = {}): Script {
  const { rig, floor } = m;
  const { u } = rig;
  const x0 = standOf(rig).x;
  const goal = footing(floor, u, to, to > x0 ? 1 : -1);
  const target = floor.islandAt(goal);
  for (let n = 0; n < 14; n++) {
    const s = standOf(rig);
    const here = floor.islandAt(s.x);
    const far = (goal - s.x) / u;
    if (here === target && Math.abs(far) < 4) break;
    const way = far > 0 ? 1 : -1;
    if (facing(m) !== way) {
      yield* turn(m, way, o.fast ? 1.25 : 1);
      if (!o.fast) yield between(m, 0.1, 0.25);
      continue;
    }
    // Ahead on this stretch: the goal, or the place to jump from.
    const [a, b] = floor.islands[here];
    const [back, front] = way > 0 ? [a, b] : [b, a];
    const brink = way > 0 ? Math.max(back + 2 * u, front - 20 * u) : Math.min(back - 2 * u, front + 20 * u);
    const reach = here === target ? Math.abs(far) : ((brink - s.x) * way) / u;
    if (here !== target && reach < 7) {
      const next = floor.islands[here + way];
      yield* over(m, front, way > 0 ? next[0] : next[1], way, o);
      continue;
    }
    if (reach >= 34 && !(o.wary && here === target && reach < 75)) {
      const bounds = reach > 230 ? 3 : reach > 128 || (reach > 84 && o.fast) ? 2 : 1;
      const long = clamp((reach + 17.5 - 9 * (bounds - 1)) / (0.86 * bounds), 46, 96);
      for (let i = 0; i < bounds; i++) yield bound(rig, floor, way, long * between(m, 0.96, 1.01), { first: i === 0, last: i === bounds - 1 });
      yield arrive(rig, floor, FREEZE);
      yield* hold(m, o.fast ? between(m, 0.04, 0.12) : o.keen ? between(m, 0.2, 0.45) : between(m, 0.35, 1.1), 0.6);
    } else {
      const slow = !!o.wary && here === target && reach > 14;
      const step = Math.min(reach, slow ? between(m, 20, 34) : reach);
      yield walk(rig, floor, s.x + way * step * u, slow ? STRETCH : STAND, slow ? 62 : 85, slow ? STRETCH : HUNCH);
      if (slow) yield* hold(m, o.keen ? between(m, 0.15, 0.35) : between(m, 0.25, 0.7), 1);
    }
  }
}
/** A gap: a narrow one it hops; at a wide one it stops, measures it with its head, gathers itself and jumps. */
function* over(m: Mouse, near: number, far: number, way: 1 | -1, { fast, keen }: Way): Script {
  const { rig, floor } = m;
  const { u } = rig;
  const x = standOf(rig).x;
  const land = far + way * 3.5 * u;
  if (Math.abs(far - near) < 19 * u) {
    if (!fast) {
      yield settle(rig, floor, { ...STRETCH, hp: -0.36, np: -0.12 }, 0.13);
      yield between(m, 0.1, 0.22);
    }
    yield bound(rig, floor, way, clamp((Math.abs(land - x) / u + 17.5) / 0.86, 46, 96), { first: true, last: true });
    yield arrive(rig, floor, FREEZE);
    yield fast ? 0.05 : between(m, 0.2, 0.5);
    return;
  }
  if (!fast) {
    // Down to look at it, up, down again a little further out.
    if (!keen) {
      yield settle(rig, floor, { ...STRETCH, hp: -0.42, np: -0.2, cp: -0.12 }, 0.15);
      yield between(m, 0.16, 0.3);
      yield settle(rig, floor, { ...HUNCH, np: 0.5, hp: 0.12 }, 0.14);
      yield between(m, 0.12, 0.26);
    }
    yield settle(rig, floor, { ...STRETCH, chest: [14, 13.6], hp: -0.3, np: -0.1 }, 0.14);
    yield between(m, 0.14, 0.24);
  }
  yield jump(rig, floor, land, fast ? 0.1 : 0.17);
  yield arrive(rig, floor, HUNCH);
  if (!fast) yield* hold(m, keen ? between(m, 0.12, 0.3) : between(m, 0.3, 0.8));
}

/** Comes up behind the letters at `x` and looks. */
export function* appear(m: Mouse, x: number, high = 1): Script {
  const { rig, floor } = m;
  const side = m.rnd() < 0.5 ? 1 : -1;
  if (m.hidden && rig.v[CH.cy] < floor.hold(x)[1] - 30 * rig.u) putBehind(rig, floor, x, side);
  yield peek(rig, floor, x, 0.05, side, 0.2);
  yield between(m, 0.25, 0.55);
  rig.sniffs = 0.5;
  yield peek(rig, floor, x, high, side, 0.16);
}
/** Sits there and looks out, for as long as nothing happens. */
export function* lookout(m: Mouse, x: number, seconds: number): Script {
  const { rig, floor } = m;
  const side = Math.sin(rig.v[CH.yp] + Math.PI) >= 0 && rig.v[CH.yp] > -Math.PI / 2 ? 1 : -1;
  let left = seconds;
  while (left > 0) {
    const t = between(m, 0.7, 2.6);
    yield t;
    left -= t;
    const what = m.rnd();
    if (what < 0.4) rig.sniffs = between(m, 0.4, 0.9);
    else if (what < 0.6) flick(rig, m.rnd() < 0.5 ? 0 : 1);
    else yield peek(rig, floor, x, between(m, 0.55, 1.05), side, 0.13, between(m, -0.6, 0.6), between(m, -0.1, 0.22));
  }
}
export function* comeOut(m: Mouse, way: 1 | -1): Script {
  yield climbOut(m.rig, m.floor, way);
  m.hidden = false;
}
export function* leave(m: Mouse, quick = 1): Script {
  if (m.hidden) yield duck(m.rig, m.floor);
  else yield dive(m.rig, m.floor, quick);
  m.hidden = true;
}
export function* stop(m: Mouse, look = 0): Script {
  yield m.hidden ? 0 : freeze(m.rig, m.floor, { look });
}
