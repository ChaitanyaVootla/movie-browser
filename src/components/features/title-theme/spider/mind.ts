/**
 * What it does and why. Each doing is a small script that hands back once a frame and can be broken off at any
 * moment. Pure: no page, no drawing. Silk and pointer are hero px, y down; the animal's world has y up.
 */
import { clamp, type Point, type Rng } from "../kit";
import { SET_A } from "./anatomy";
import { createAnimal, jolt, plant, spinneretOf, stepGestures, stepInAir, stepOnFeet, type Animal, type Ground } from "./animal";
import { climb, hangAxes, hangFrom, HOLD_AT, hangSpeed, rideHang, stepHang, type Hang } from "./hang";
import { push, stepStrand, throwStrand, type Strand } from "./net";
import { fell, holdOnOrb, onSpiral, ORB_TIMES, spinOrb, stepOrb, type Orb, type OrbPlan } from "./orb";
import { axesOf, axesOnPane, quatOf, slerp, wrapAngle, type Quat, type V3 } from "./vec";

export interface World {
  /** Body length, px. */
  size: number;
  home: Point & { heading: number };
  /** Places it likes to go to, on the letters' edge and on the glass round them. */
  spots: readonly Point[];
  /** Words, buttons and faces: it neither stands nor hangs here. */
  blocked: (x: number, y: number) => boolean;
  ground: Ground;
  /** The lowest it may hang at this x, y down. */
  floor: (x: number) => number;
  orb: OrbPlan | null;
  /** Mean gap between its own doings, seconds. */
  gap: number;
}
export interface Hand extends Point {
  vx: number;
  vy: number;
  /** Seconds since it last moved. */
  ago: number;
}
export interface Mind {
  readonly animal: Animal;
  readonly strands: Strand[];
  readonly orb: Orb | null;
  /** The line it hangs on, if it does. */
  readonly hang: Hang | null;
  /** The silk behind a leap: made fast here. */
  readonly trail: Point | null;
  /** Seconds until it does something by itself. */
  readonly rest: number;
  /** One step; false = everything is still. */
  /** The loop slept this long. */
  nap: (seconds: number) => void;
  step: (dt: number, hand: Hand | null) => boolean;
  /** A click at this place. */
  click: (x: number, y: number) => void;
  /** Taken hold of, carried and let go. */
  grip: (x: number, y: number) => boolean;
  carry: (hand: Hand) => void;
  release: (hand: Hand | null) => void;
  near: (x: number, y: number) => boolean;
  touches: (x: number, y: number) => "spider" | "silk" | null;
  move: (world: World) => void;
  jump: (what: string) => void;
}
type Doing = Generator<void, void, number>;
const MOST_LINES = 5;
const flip = (p: Point): V3 => [p.x, -p.y, 0];
const ease = (t: number) => t * t * (3 - 2 * t);

export function createMind(start: World, rng: Rng): Mind {
  let w = start;
  const a = createAnimal(w.size, w.home.x, -w.home.y, w.home.heading);
  const strands: Strand[] = [];
  let orb: Orb | null = null;
  let hang: Hang | null = null;
  let trail: Point | null = null;
  let doing: Doing | null = null;
  /** What may break it off: nothing (2), a click (1), the pointer too (0). */
  let firm = 0;
  let wait = 2.2;
  let shy = 0;
  let hand: Hand | null = null;
  let held: Hand | null = null;
  let pulled: { strand: Strand; knot: number } | null = null;
  let webHand: { knot: number; at: Point } | null = null;
  let clicked: Point | null = null;
  let goes = 0;
  let caught = 0;
  let last = -1;
  /** On landing its axes turn from how it flew to how it stands. */
  let turnIn: { from: Quat; t: number; time: number } | null = null;
  let flying = false;

  const at = (): Point => ({ x: a.c[0], y: -a.c[1] });
  const toHand = (p: Point | null): number => (p ? Math.hypot(p.x - a.c[0], p.y + a.c[1]) / w.size : Infinity);
  const between = (lo: number, hi: number) => lo + (hi - lo) * rng();
  const begin = (d: Doing, how: number) => {
    doing = d;
    firm = how;
    a.threat = 0;
    a.crouch = 0;
    a.rear = 0;
  };
  const ground: Ground = {
    z: (x, y) => (onWeb(x, -y) ? 0.03 * w.size : w.ground.z(x, y)),
    hold: (x, y, r) => {
      const p = onWeb(x, -y) && orb ? holdOnOrb(orb, x, -y, r * 2.4) : null;
      return p ? { x: p.x, y: -p.y } : w.ground.hold(x, y, r);
    },
  };
  function onWeb(x: number, y: number): boolean {
    return !!orb && orb.falling < 0 && orb.age > ORB_TIMES.hub && Math.hypot(x - orb.hub.x, y - orb.hub.y) < orb.radius * 1.15;
  }

  // ---- Small movements, used by the larger ones ----
  function* pause(s: number): Doing {
    a.speed = 0;
    a.turn = 0;
    for (let t = 0; t < s; ) t += yield;
  }
  /** Turns on the spot with proper steps. */
  function* face(heading: number, rate = 6.5, slack = 0.12): Doing {
    for (let guard = 0; guard < 240; guard++) {
      const off = wrapAngle(heading - a.heading);
      a.speed = 0;
      if (Math.abs(off) < slack) break;
      a.turn = clamp(off * 9, -rate, rate);
      yield;
    }
    a.turn = 0;
  }
  const headingTo = (p: Point) => Math.atan2(-p.y - a.c[1], p.x - a.c[0]);
  /** One dash: it is off at once, always goes where it looks, and stops dead. */
  function* dash(to: Point, pace: number, near = 0.1): Doing {
    const top = pace * w.size;
    for (let t = 0; t < 3; ) {
      const far = Math.hypot(to.x - a.c[0], -to.y - a.c[1]);
      if (far < near * w.size) break;
      const off = wrapAngle(headingTo(to) - a.heading);
      a.turn = clamp(off * 11, -10, 10) * clamp(far / (0.5 * w.size), 0.2, 1);
      const free = Math.max(0, Math.cos(off)) ** 3;
      const goal = Math.min(top, Math.sqrt(2 * 26 * w.size * far)) * free;
      const dt: number = yield;
      a.speed += clamp(goal - a.speed, -60 * w.size * dt, 46 * w.size * dt);
      t += dt;
    }
    if (a.speed > 2.5 * w.size) jolt(a, -1.3);
    a.speed = 0;
    a.turn = 0;
  }
  /** A longer way goes in dashes, with stops between them to feel and look. */
  function* walk(to: Point, pace: number, stops = true): Doing {
    for (let guard = 0; guard < 6; guard++) {
      const p = at();
      const far = Math.hypot(to.x - p.x, to.y - p.y) / w.size;
      if (far < 0.15) return;
      const share = stops && far > 1.7 ? between(1, 1.6) / far : 1;
      if (Math.abs(wrapAngle(headingTo(to) - a.heading)) > 1) yield* face(headingTo(to), 9, 0.5);
      yield* dash({ x: p.x + (to.x - p.x) * share, y: p.y + (to.y - p.y) * share }, pace);
      if (share === 1) return;
      yield* pause(between(0.12, 0.45));
      if (rng() < 0.4) yield* feel(0.5);
    }
  }
  function* feel(time = 0.95, leg = rng() < 0.5 ? 0 : 1): Doing {
    a.feel = { leg, t: 0, taps: rng() < 0.5 ? 2 : 3, time };
    while (a.feel.t >= 0) yield;
  }

  // ---- Off the glass ----
  function letGoOfGlass(): void {
    flying = true;
    turnIn = null;
    a.feel.t = -1;
    a.threat = 0;
  }
  function touchDown(heading: number, time = 0.22): void {
    turnIn = { from: quatOf(a.axes), t: 0, time };
    flying = false;
    hang = null;
    a.heading = heading;
    a.speed = 0;
    a.turn = 0;
    a.feet.forEach((f, i) => plant(f, SET_A.includes(i) ? 0.09 : 0.13));
  }
  /** Gathers itself, throws itself off with its hind legs, lands on all eight. `to` may move. */
  function* leap(to: () => Point, land: number | null, height = 0.9): Doing {
    if (!flying) {
      for (let t = 0; t < 0.13; t += yield) {
        a.crouch = -0.075;
        a.rear = 0.14;
      }
      a.crouch = 0;
      a.rear = 0;
      trail = { x: spinneretOf(a)[0], y: -spinneretOf(a)[1] };
    }
    letGoOfGlass();
    hang = null;
    const from: V3 = [...a.c];
    const q0 = quatOf(a.axes);
    const goal = flip(to());
    const far = Math.hypot(goal[0] - from[0], goal[1] - from[1]) / w.size;
    const time = clamp(0.2 + 0.055 * far, 0.24, 0.46);
    const way = Math.atan2(goal[1] - from[1], goal[0] - from[0]);
    const q1 = quatOf(axesOnPane(land ?? way));
    const deep = land === null ? 0.8 * w.size : 0.22 * w.size;
    const turn = quatOf(axesOnPane(far > 0.6 ? way : (land ?? way)));
    for (let t = 0; t < 1; ) {
      const dt: number = yield;
      t = Math.min(1, t + dt / time);
      const g = flip(to());
      const hop = 4 * t * (1 - t);
      a.c = [from[0] + (g[0] - from[0]) * t, from[1] + (g[1] - from[1]) * t + hop * height * 0.5 * w.size, from[2] + (deep - from[2]) * t + hop * height * w.size];
      a.axes = axesOf(slerp(slerp(q0, turn, ease(clamp(t / 0.35, 0, 1))), q1, ease(clamp((t - 0.35) / 0.65, 0, 1))));
      a.air = t < 0.6 ? "tuck" : "reach";
      // The hind feet push until they are left behind.
      stepInAir(a, dt, (i) => i < 4 || t > 0.16, 7.5);
    }
    if (land === null) return;
    const from2 = trail;
    touchDown(land);
    jolt(a, -1.8, 2.6);
    a.height.v -= 1.6;
    if (from2) leaveSilk(from2);
    trail = null;
    yield* pause(0.3);
  }
  /** The thread behind a leap stays for a moment, sags and is gone. */
  function leaveSilk(from: Point): void {
    const s = spinneretOf(a);
    strands.push(throwStrand(from, { x: s[0], y: -s[1] }, rng, { slack: 1.03, life: 1.1, fly: 0.01, discs: false }));
  }
  const depth = () => 0.8 * w.size;
  function* swingOn(seconds: number, anchor: () => Point, stop: () => boolean = () => false): Doing {
    for (let t = 0; t < seconds && hang && !stop(); ) {
      const dt: number = yield;
      t += dt;
      stepHang(hang, dt, flip(anchor()), depth());
      rideHang(a, hang, dt);
    }
  }
  /** Turns round on the line, climbs it leg over leg, and is on the glass again. */
  function* climbUp(anchor: Point, pace = 3.1): Doing {
    if (!hang) return;
    hang.flipGoal = 1;
    hang.twistGoal = 0;
    a.air = "climb";
    const pull = () => (hang ? hang.flip : 0);
    while (hang && hang.rest > 0.42 * w.size) {
      const dt: number = yield;
      if (pull() > 0.8) climb(hang, dt, pace * w.size * clamp(0.35 + hang.climbed / (0.4 * w.size), 0.35, 1));
      stepHang(hang, dt, flip(anchor), pull() > 0.8 && hang.rest < 0.9 * w.size ? 0.42 * w.size : depth());
      rideHang(a, hang, dt);
    }
    if (!hang) return;
    const f = hangAxes(hang).f;
    touchDown(Math.atan2(f[1], f[0]), 0.26);
    yield* pause(0.12);
  }
  const fallTo = (from: Point, want: number): number => {
    const low = w.floor(from.x) - from.y;
    return clamp(Math.min(want * w.size, low - (HOLD_AT + 1.15) * w.size), 0.12 * w.size, 6 * w.size);
  };
  /** Lets itself fall from where it stands, bounces on its thread and comes up again. */
  function* drop(want: number, startled: boolean): Doing {
    const s = spinneretOf(a);
    const from = { x: s[0], y: -s[1] };
    if (startled) {
      a.crouch = -0.08;
      yield* pause(0.05);
    } else yield* face(-Math.PI / 2, 5, 0.3);
    const p = spinneretOf(a);
    const tie = startled ? from : { x: p[0], y: -p[1] };
    letGoOfGlass();
    hang = hangFrom(a, flip(tie), [p[0], p[1], 0], [startled ? between(-0.6, 0.6) * w.size : 0, 0, 0]);
    // It turns head down as it falls, from however it stood.
    const q = quatOf(a.axes);
    hang.goal = Math.max(hang.rest, fallTo(tie, want));
    a.air = startled ? "tuck" : "hang";
    let t = 0;
    const seconds = startled ? 1.5 : between(1.7, 2.6);
    while (t < seconds && hang) {
      const dt: number = yield;
      t += dt;
      if (t > 0.28) a.air = "hang";
      stepHang(hang, dt, flip(tie), depth());
      rideHang(a, hang, dt);
      if (t < 0.34) a.axes = axesOf(slerp(q, quatOf(a.axes), ease(t / 0.34)));
    }
    yield* climbUp(tie, startled ? 3.9 : 2.9);
    yield* goHome();
  }
  function* goHome(): Doing {
    firm = 1;
    if (toHand(w.home) > 3.2) yield* leap(() => w.home, w.home.heading);
    else yield* walk(w.home, 5);
    yield* face(w.home.heading, 4.5);
  }

  // ---- The visitor's hand ----
  const watchful = () => !!hand && !w.blocked(hand.x, hand.y) && toHand(hand) < 3.1;
  /** Stops dead, turns, lifts its front legs; only then does it run or jump. */
  function* meet(): Doing {
    a.crouch = -0.045;
    yield* pause(0.17);
    if (hand && toHand(hand) > 0.9) yield* face(headingTo(hand), 8, 0.35);
    const hold = between(0.5, 0.85);
    for (let t = 0; t < hold; ) {
      const dt: number = yield;
      t += dt;
      a.threat = Math.min(1, a.threat + dt * 6.5);
      a.crouch = -0.03;
      a.rear = 0.34 * a.threat;
      if (!watchful() || !hand) break;
      const off = wrapAngle(headingTo(hand) - a.heading);
      a.turn = toHand(hand) > 0.6 && Math.abs(off) > 0.4 ? clamp(off * 4, -4, 4) : 0;
      if (Math.hypot(hand.vx, hand.vy) > 1100 && toHand(hand) < 2 && t > 0.12) break;
    }
    a.turn = 0;
    const near = watchful();
    const wild = !!hand && Math.hypot(hand.vx, hand.vy) > 900;
    while (a.threat > 0) {
      a.threat = Math.max(0, a.threat - 0.16);
      a.rear = 0.2 * a.threat;
      yield;
    }
    a.crouch = 0;
    a.rear = 0;
    shy = 1;
    if (!near) return;
    caught++;
    // It jumps at a calm hand, and runs from a wild one; now and then the other way round.
    if (!wild && caught % 3 !== 0) yield* jumpAt();
    else yield* flee();
  }
  function* flee(): Doing {
    firm = 1;
    const p = at();
    const from = hand ?? p;
    let best = w.home as Point;
    let most = -Infinity;
    for (const s of [...w.spots, w.home]) {
      const far = Math.hypot(s.x - from.x, s.y - from.y) / w.size - 0.4 * Math.abs(Math.hypot(s.x - p.x, s.y - p.y) / w.size - 2.6);
      if (far > most && Math.hypot(s.x - p.x, s.y - p.y) > w.size) {
        most = far;
        best = s;
      }
    }
    yield* walk(best, 8.5, false);
    yield* pause(0.25);
    if (hand) yield* face(headingTo(hand), 8, 0.3);
    firm = 0;
    yield* pause(between(0.5, 1.1));
    if (toHand(w.home) > 0.5 && !watchful()) yield* goHome();
  }
  /** Jumps onto the pointer, falls on its thread and hangs from it: now the hand swings it. */
  function* jumpAt(): Doing {
    firm = 2;
    const tip = (): Point => held ?? hand ?? at();
    yield* leap(tip, null);
    yield* dangle(tip, 11);
  }
  function* dangle(tip: () => Point, most: number): Doing {
    firm = 2;
    letGoOfGlass();
    trail = null;
    const start = tip();
    hang = hangFrom(a, flip(start), [start.x, -start.y, 0]);
    hang.rest = Math.min(hang.rest, 0.3 * w.size);
    hang.goal = fallTo(start, 1.15);
    a.air = "carry";
    clicked = null;
    let bad = 0;
    let spell = 0;
    for (let t = 0; hang && !clicked; ) {
      const dt: number = yield;
      t += dt;
      spell += dt;
      const p = tip();
      if (!held) {
        // Words and buttons stay free, and it does not cling to a hand that has gone.
        bad = !hand || w.blocked(p.x, p.y) || w.blocked(a.c[0], -a.c[1]) ? bad + dt : 0;
        if (bad > 0.3 || t > most || fallTo(p, 1) < 0.2 * w.size) break;
      }
      hang.goal = Math.min(hang.goal, fallTo(p, 1.6));
      if (hang.rest > hang.goal + 1) hang.rest = Math.max(hang.goal, hang.rest - 5 * w.size * dt);
      if (spell > 2.6 && hangSpeed(hang) < 1.2 * w.size) {
        // Left alone it lets itself down a little, or takes some in.
        spell = -between(0, 1.5);
        hang.goal = fallTo(p, between(0.9, 1.6));
        hang.twistGoal = between(-0.7, 0.7);
      }
      a.air = hangSpeed(hang) > 5 * w.size ? "carry" : "hang";
      stepHang(hang, dt, flip(p), depth());
      rideHang(a, hang, dt);
    }
    if (!hang) return;
    shy = 1.4;
    if (clicked) {
      // Pinned to the glass where the click was.
      const tie = clicked;
      clicked = null;
      yield* swingOn(1.3, () => tie);
      yield* climbUp(tie);
      yield* goHome();
    } else {
      trail = tip();
      yield* leap(() => w.home, w.home.heading, 1);
    }
  }
  /** Carried off and let go: the thread sticks where the hand let go, with the hand's own speed in it. */
  function* thrown(tie: Point): Doing {
    firm = 2;
    const free = !w.blocked(tie.x, tie.y);
    if (hang) hang.goal = Math.min(Math.max(hang.goal, fallTo(tie, 1.7)), fallTo(tie, 2.2));
    yield* swingOn(free ? 2.1 : 0.12, () => tie);
    if (!free || !hang) {
      trail = tie;
      yield* leap(() => w.home, w.home.heading);
      return;
    }
    yield* climbUp(tie);
    yield* goHome();
  }

  // ---- Silk ----
  function shoot(to: Point): Strand {
    const s = spinneretOf(a);
    const g = flying ? { x: s[0], y: s[1] } : w.ground.hold(s[0], s[1], w.size * 0.6);
    const line = throwStrand({ x: g.x, y: -g.y }, to, rng);
    strands.push(line);
    while (strands.filter((q) => q.discs && q.broken < 0).length > MOST_LINES) {
      const old = strands.find((q) => q.discs && q.broken < 0);
      if (!old) break;
      old.life = old.age;
      if (old.broken < 0) break;
    }
    return line;
  }
  /** Throws a line, then lays a leg on it and feels how it sings. */
  function* line(to: Point): Doing {
    jolt(a, 0.9, 2.4);
    const s = shoot(to);
    yield* pause(s.fly + 0.03);
    const k = s.net.knots[7];
    push(s.net, k.x, k.y, 90, 0, -520);
    yield* pause(0.12);
    yield* face(headingTo(to), 8, 0.5);
    yield* feel(1.1);
    a.drum = 0.8;
    yield* pause(0.4);
    if (toHand(w.home) > 0.6) yield* goHome();
  }
  /** Throws a line and swings out on it, then climbs it to where the click was. */
  function* swing(to: Point): Doing {
    firm = 2;
    yield* face(headingTo(to), 11, 0.6);
    const s = shoot(to);
    yield* pause(s.fly + 0.05);
    const gone = strands.indexOf(s);
    if (gone >= 0) strands.splice(gone, 1);
    for (let t = 0; t < 0.12; t += yield) a.crouch = -0.08;
    a.crouch = 0;
    const q = quatOf(a.axes);
    const p = spinneretOf(a);
    letGoOfGlass();
    const far = Math.hypot(p[0] - to.x, p[1] + to.y);
    hang = hangFrom(a, flip(to), [to.x, -to.y, 0], [(to.x - a.c[0]) * 1.1, 0.8 * w.size, 0]);
    hang.goal = Math.min(far, fallTo(to, 6));
    a.air = "carry";
    for (let t = 0; t < 2.3 && hang; ) {
      const dt: number = yield;
      t += dt;
      // Too long for the room below: it takes line in while it swings.
      if (hang.rest > hang.goal) hang.rest = Math.max(hang.goal, hang.rest - 4.5 * w.size * dt);
      stepHang(hang, dt, flip(to), depth());
      rideHang(a, hang, dt);
      if (t < 0.3) a.axes = axesOf(slerp(q, quatOf(a.axes), ease(t / 0.3)));
      if (t > 1.1) a.air = "hang";
    }
    yield* climbUp(to, 3.6);
    yield* pause(0.25);
    yield* goHome();
  }
  /** The third go: a whole web across the corner of the title, and the dew on it. */
  function* weave(plan: OrbPlan): Doing {
    firm = 2;
    const pace = 5.4 * w.size;
    const web = spinOrb(plan, pace * 1.12, rng);
    yield* leap(() => plan.hub, -Math.PI / 2, 0.7);
    orb = web;
    web.age = ORB_TIMES.hub - 0.42;
    // The spokes go out from under it while it turns on the hub.
    while (web.age < ORB_TIMES.spiral - 0.05) {
      a.turn = 5.2;
      yield;
    }
    a.turn = 0;
    // Round and round, from outside in, its spinnerets over the thread it lays.
    for (let p = onSpiral(web, web.age); p; p = onSpiral(web, web.age)) {
      const [dx, dy] = [p.x - web.hub.x, p.y - web.hub.y];
      const r = Math.hypot(dx, dy) || 1;
      const inner = Math.max(0, r - 0.42 * w.size) / r;
      const next = onSpiral(web, web.age + 0.09) ?? p;
      const way = Math.atan2(-(next.y - p.y), next.x - p.x);
      const goal = { x: web.hub.x + dx * inner + Math.cos(way) * 0.3 * w.size, y: web.hub.y + dy * inner - Math.sin(way) * 0.3 * w.size };
      const far = Math.hypot(goal.x - a.c[0], -goal.y - a.c[1]);
      const steer = far > 0.35 * w.size ? headingTo(goal) : way;
      a.turn = clamp(wrapAngle(steer - a.heading) * 10, -9, 9);
      const dt: number = yield;
      a.speed += (clamp(far * 7, 0, pace * 1.35) - a.speed) * (1 - Math.exp(-dt * 14));
    }
    yield* walk(web.hub, 5, false);
    yield* face(-Math.PI / 2, 5);
    firm = 0;
    yield* keepWeb(web);
  }
  function* keepWeb(web: Orb): Doing {
    // It waits head down on the hub, a leg on the threads, until the web has had its time.
    while (web.age < web.spun + 13 && web.falling < 0) {
      yield* pause(between(1, 2));
      if (rng() < 0.6) yield* feel(0.8);
    }
    firm = 1;
    yield* leap(() => w.home, w.home.heading);
    fell(web);
  }
  /** Something shook the web: it is there in a dash, and goes back to wait. */
  function* rush(web: Orb, p: Point): Doing {
    firm = 1;
    const [dx, dy] = [p.x - web.hub.x, p.y - web.hub.y];
    const k = Math.min(1, (web.radius * 0.75) / (Math.hypot(dx, dy) || 1));
    yield* pause(0.12);
    yield* walk({ x: web.hub.x + dx * k, y: web.hub.y + dy * k }, 7.5, false);
    yield* feel(0.7);
    yield* walk(web.hub, 4.5, false);
    yield* face(-Math.PI / 2, 5);
    firm = 0;
    yield* keepWeb(web);
  }

  // ---- Left to itself ----
  function* stroll(): Doing {
    const p = at();
    const near = w.spots.filter((s) => {
      const far = Math.hypot(s.x - p.x, s.y - p.y) / w.size;
      return far > 1 && far < 5;
    });
    const to = near[Math.floor(rng() * near.length)];
    if (!to) return;
    yield* feel(0.6);
    yield* walk(to, 6);
    yield* pause(between(0.5, 1.2));
    yield* feel();
    yield* walk(w.home, 6);
    yield* face(w.home.heading, 5);
  }
  function* fidget(): Doing {
    a.drum = 0.9;
    yield* pause(0.35);
    yield* face(w.home.heading + between(-0.7, 0.7), 4.5);
    yield* feel();
  }
  const own: (() => Doing)[] = [
    () => feel(),
    () => stroll(),
    () => fidget(),
    () => (w.floor(at().x) - at().y > 3.2 * w.size ? drop(2.1, false) : stroll()),
  ];
  const ownDoing = (i: number) => begin(own[i](), 0);

  /** Breaks off what it does; from the air it lands first. */
  function click(x: number, y: number): void {
    const p = { x, y };
    wait = between(2, 4) * (w.gap / 4);
    if (firm === 2 || flying) {
      if (hang && hand && !held) clicked = p;
      else shoot(p);
      return;
    }
    if (orb && orb.falling < 0 && onWeb(x, y) && orb.age > orb.spun) {
      push(orb.net, x, y, 46, 0, 300);
      begin(rush(orb, p), 1);
      return;
    }
    if (toHand(p) < 0.85) {
      begin(drop(2, true), 2);
      return;
    }
    goes++;
    const kind = goes % 3;
    if (kind === 0 && w.orb && !orb) begin(weave(w.orb), 2);
    else if (kind === 2 && y < -a.c[1] - 0.3 * w.size && !w.blocked(x, y) && fallTo(p, 6) > 0.9 * w.size) begin(swing(p), 2);
    else begin(line(p), 1);
  }

  const silkAt = (x: number, y: number, r: number) => {
    let best: { strand: Strand; knot: number } | null = null;
    let near = r;
    for (const s of strands) if (s.broken < 0 && s.discs) s.net.knots.forEach((k, i) => {
      const d = Math.hypot(k.x - x, k.y - y);
      if (!k.pin && d < near) {
        near = d;
        best = { strand: s, knot: i };
      }
    });
    return best as { strand: Strand; knot: number } | null;
  };
  const webAt = (x: number, y: number): number => {
    if (!orb || orb.falling >= 0 || orb.age < orb.spun) return -1;
    let best = -1;
    let near = 22;
    orb.net.knots.forEach((k, i) => {
      const d = Math.hypot(k.x - x, k.y - y);
      if (!k.pin && d < near) {
        near = d;
        best = i;
      }
    });
    return best;
  };

  function stepBody(dt: number): void {
    if (flying) return;
    stepOnFeet(a, dt, ground);
    stepGestures(a, dt);
    if (!turnIn) return;
    turnIn.t += dt / turnIn.time;
    if (turnIn.t >= 1) turnIn = null;
    else a.axes = axesOf(slerp(turnIn.from, quatOf(a.axes), ease(turnIn.t)));
  }
  const settled = (): boolean =>
    !flying && !turnIn && a.settle > 0.5 && a.drum <= 0 && a.feet.every((f) => f.swing < 0) &&
    [a.pitch, a.roll, a.yaw, a.bellyPitch, a.bellyYaw, a.height].every((s) => Math.abs(s.v) < 0.012);

  return {
    animal: a,
    strands,
    get orb() {
      return orb;
    },
    get hang() {
      return hang;
    },
    get trail() {
      return trail;
    },
    get rest() {
      return wait;
    },
    nap: (seconds) => {
      wait -= seconds;
      shy = Math.max(0, shy - seconds);
      for (const s of strands) s.age += seconds;
      if (orb) orb.age += seconds;
    },
    step: (passed, pointer) => {
      // The first frame after a sleep can come with no time in it.
      const dt = clamp(passed, 0.001, 0.05);
      hand = pointer;
      shy = Math.max(0, shy - dt);
      if (!held && firm === 0 && shy <= 0 && hand && hand.ago < 0.25 && watchful() && !(orb && orb.falling < 0)) begin(meet(), 1);
      if (doing) {
        if (doing.next(dt).done) {
          doing = null;
          firm = 0;
          wait = between(0.55, 1.6) * w.gap;
        }
      } else {
        wait -= dt;
        if (wait <= 0) {
          let i = Math.floor(rng() * own.length);
          if (i === last) i = (i + 1) % own.length;
          last = i;
          ownDoing(i);
        }
      }
      stepBody(dt);
      // The hand brushes through the silk.
      if (hand && hand.ago < 0.06 && !pulled && !webHand) {
        const [vx, vy] = [clamp(hand.vx, -900, 900), clamp(hand.vy, -900, 900)];
        for (const s of strands) if (s.age > s.fly) push(s.net, hand.x, hand.y, 26, vx * 0.16, vy * 0.16);
        if (orb && orb.age > orb.spun) push(orb.net, hand.x, hand.y, 34, vx * 0.12, vy * 0.12);
      }
      let live = false;
      for (let i = strands.length - 1; i >= 0; i--) {
        const s = strands[i];
        const pull = pulled?.strand === s && held ? { knot: pulled.knot, at: held } : null;
        if (!stepStrand(s, dt, pull)) strands.splice(i, 1);
        live ||= s.speed > 3 || s.age > s.life - 3.6;
      }
      // It may have been called away from its web; that falls all the same.
      if (orb && orb.age > orb.spun + 17) fell(orb);
      if (orb && !stepOrb(orb, dt, webHand && held ? { knot: webHand.knot, at: held } : null, rng)) orb = null;
      const web = !!orb && (orb.speed > 2.5 || orb.falling >= 0 || orb.age < orb.spun + 3.4);
      const wakes = strands.reduce((m, s) => Math.min(m, s.life - 3.6 - s.age), Infinity);
      if (doing || live || web || !settled()) return true;
      wait = Math.min(wait, Math.max(0.02, wakes));
      return false;
    },
    click,
    near: (x, y) => toHand({ x, y }) < 1.05,
    touches: (x, y) => (toHand({ x, y }) < 1.05 ? "spider" : silkAt(x, y, 22) || webAt(x, y) >= 0 ? "silk" : null),
    grip: (x, y) => {
      held = { x, y, vx: 0, vy: 0, ago: 0 };
      if (toHand(held) < 1.05) {
        if (firm < 2 && !flying) begin(pause(9), 1);
        return true;
      }
      pulled = silkAt(x, y, 30);
      const k = pulled ? -1 : webAt(x, y);
      webHand = k >= 0 ? { knot: k, at: held } : null;
      if (!pulled && !webHand) held = null;
      return !!held;
    },
    carry: (p) => {
      if (!held) return;
      const first = held.ago === 0 && !pulled && !webHand;
      held = { ...p, ago: 0.001 };
      if (first && !hang) begin(dangle(() => held ?? hand ?? at(), Infinity), 2);
    },
    release: (p) => {
      const was = held;
      held = null;
      webHand = null;
      if (pulled) {
        pulled = null;
        return;
      }
      if (!was || !flying || !hang) return;
      begin(thrown({ x: (p ?? was).x, y: (p ?? was).y }), 2);
    },
    move: (next) => {
      const k = next.size / w.size;
      w = next;
      a.size = next.size;
      if (doing || k !== 1 || Math.hypot(a.c[0] - w.home.x, a.c[1] + w.home.y) > 1) {
        const fresh = createAnimal(w.size, w.home.x, -w.home.y, w.home.heading);
        Object.assign(a, fresh);
        doing = null;
        flying = false;
        hang = null;
        trail = null;
        orb = null;
        strands.length = 0;
        firm = 0;
      }
    },
    jump: (what) => {
      const i = ["feel", "stroll", "fidget", "drop"].indexOf(what);
      if (i >= 0) ownDoing(i);
      else if (what === "orb" && w.orb && !orb) begin(weave(w.orb), 2);
    },
  };
}
