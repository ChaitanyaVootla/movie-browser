/**
 * What the raven does next: stands and looks about, answers the pointer, flies when he is
 * clicked, comes to a hand that is held, lands where it lets go. Knows the stage and the
 * clock, not the page.
 */
import { clamp } from "../kit/geometry";
import { between, pick, type Rng } from "../kit/rng";
import type { ActName } from "./acts";
import { flightAt, planFlight, type Flight, type Frame, type Spot } from "./flight";
import { createHover, type Hover } from "./hover";
import { greatRound, nearestPerch, shortWay, type Perch, type Stage } from "./layout";
import { jerk } from "./motion";
import { mixPose, type Pose } from "./pose";
import { createStand, type Gaze, type Stand } from "./stand";
import type { V3 } from "./vec";

export type Mode = "stand" | "fly" | "hover";

export interface DirectorEvents {
  /** The leap, with the place he leaves. */
  leap: (from: Spot) => void;
  land: (at: Perch) => void;
  croak: () => void;
}

export interface Director {
  mode: () => Mode;
  perch: () => Perch;
  stand: () => Stand;
  /** 0..1 through a flight; -1 when there is none. */
  progress: () => number;
  /** On a great round: past the throne and behind it. */
  rounding: () => boolean;
  enter: (stage: Stage) => void;
  step: (now: number, dt: number) => Frame;
  /** Something still moves at `now`. */
  busy: (now: number) => boolean;
  /** When to look again if nothing moves, ms from now. */
  nextIn: (now: number) => number;
  /** The pointer is here (px); null when it left. */
  watch: (now: number, at: { x: number; y: number } | null) => void;
  round: (now: number) => void;
  goTo: (now: number, x: number, y: number) => boolean;
  hold: (now: number, x: number, y: number) => void;
  drag: (x: number, y: number) => void;
  release: (now: number, x: number | null, y: number | null) => void;
  /** Does `name` now, whatever he was about to do. */
  act: (now: number, name: ActName) => void;
}

/** What he does when nobody plays, with how likely it is. */
const IDLE: readonly (readonly [ActName, number])[] = [["rouse", 3], ["flick", 4], ["shift", 4], ["call", 2.4], ["preen", 2.4], ["stretch", 1.8], ["wipe", 1.6], ["peck", 1.8]];
const HANDS_OFF_MS = 2600;
const CALM_MS = 24000;

export function createDirector(rng: Rng, restless: number, on: DirectorEvents): Director {
  let stage: Stage | null = null;
  let mode: Mode = "stand";
  let perch = 0;
  let target = 0;
  let stand: Stand = createStand(rng, Math.PI + 0.4);
  let flight: Flight | null = null;
  let leapAt = 0;
  let leapt = false;
  let round = false;
  let hover: Hover | null = null;
  let hand: { x: number; y: number } | null = null;
  let last: Frame | null = null;
  let fade: { pose: Pose; t0: number; ms: number } | null = null;
  let born = -1;
  /** The last time anyone did something with him. */
  let touched = -1e9;
  let greeted = false;
  let nextAct = 0;
  let recent: ActName[] = [];
  let pointer: { x: number; y: number; at: number } | null = null;
  let nearSince = -1;
  let eye: Gaze = 1;
  let frontal = false;
  let cocked = 0.3;
  let croaked = 0;
  let restUntil = 0;
  let clock = 0;

  const here = (): Perch => (stage ? stage.perches[Math.min(perch, stage.perches.length - 1)] : { x: 0, y: 0, z: 0, on: "letter", yaw: Math.PI + 0.42 });
  const melt = (now: number, ms: number) => {
    if (last) fade = { pose: last.pose, t0: now, ms };
  };
  /** Nobody has played for a while: he dozes, and so does the page. */
  const calm = (now: number) => now - Math.max(born, touched) > CALM_MS;
  const later = (now: number, lo: number, hi: number) => {
    nextAct = now + (between(rng, lo, hi) * (calm(now) ? 2.3 : 1)) / Math.max(0.15, restless);
  };

  const fly = (now: number, to: number, f: Flight, isRound: boolean) => {
    flight = f;
    target = to;
    round = isRound;
    leapAt = now + f.windup;
    leapt = false;
    mode = "fly";
    touched = now;
    melt(now, f.air ? 200 : 130);
  };
  const landed = (now: number) => {
    if (!flight || !stage) return;
    perch = target;
    melt(now, 150);
    stand = createStand(rng, here().yaw);
    stand.act(now, "settle", rng() < 0.5 ? 1 : -1);
    stand.jolt(1.35);
    mode = "stand";
    flight = null;
    round = false;
    restUntil = now + between(rng, 15000, 24000);
    later(now, 2600, 4200);
    on.land(here());
  };

  /** A place on the picture as he sees it: from his feet, in his lengths. */
  const seenFrom = (x: number, y: number, z: number): V3 => {
    const p = here();
    const u = stage?.unit ?? 1;
    return [(x - p.x) / u, (p.y - y) / u, (z - p.z) / u];
  };

  /** Where he hovers for a hand at (x, y): his feet over it, all of him in the picture. */
  const overHand = (h: { x: number; y: number }): Spot => {
    if (!stage) return { ...h, z: 40 };
    const u = stage.unit;
    return { x: clamp(h.x, u * 0.5, stage.width - u * 0.5), y: Math.max(h.y - u * 0.1, u * 0.95), z: 40 };
  };

  const glance = (now: number) => {
    if (!stage || !stand.free(now)) return;
    const u = stage.unit;
    const p = here();
    const watching = pointer && now - pointer.at < HANDS_OFF_MS;
    if (pointer && watching) {
      const d = Math.hypot(pointer.x - p.x, pointer.y - (p.y - u * 0.8));
      const near = d < u * 1.5;
      if (near && nearSince < 0) nearSince = now;
      if (!near) nearSince = -1;
      if (near && now - nearSince > 1150 && !stand.acting()) {
        nearSince = now + 2500;
        // Comes over to the hand's side: another letter, or a turn on this one.
        const next = nearestPerch(stage.perches, pointer.x, p.y, perch);
        const q = stage.perches[next];
        if (q && Math.abs(q.x - pointer.x) + u * 0.12 < Math.abs(p.x - pointer.x) && Math.hypot(q.x - p.x, q.y - p.y) < u * 2.4) {
          fly(now, next, planFlight(rng, shortWay(p, q, u), stand.facing(), q.yaw, u), false);
          return;
        }
        const wants = pointer.x < p.x ? Math.PI + 0.42 : -0.42;
        if (Math.cos(wants) * Math.cos(stand.facing()) < 0) {
          stand.turn(now, wants);
          return;
        }
      }
      const at = seenFrom(pointer.x, pointer.y, u * (near ? 0.9 : 1.6));
      if (near) {
        // Never the same look twice: this eye, that eye, both and closer, the crown tipped over.
        frontal = !frontal && rng() < 0.45;
        if (!frontal) eye = eye === 1 ? -1 : 1;
        cocked = -Math.sign(cocked) * between(rng, 0.12, 0.5);
        stand.look(now, { at, gaze: frontal ? 0 : eye, reach: clamp(1.7 - d / u, 0.35, 1.25) * (frontal ? 1.15 : 0.8), tilt: cocked }, between(rng, 210, 720));
        return;
      }
      if (rng() < 0.42) eye = eye === 1 ? -1 : 1;
      stand.look(now, { at, gaze: eye, tilt: rng() < 0.3 ? between(rng, -0.35, 0.35) : 0 }, between(rng, 190, 620));
      return;
    }
    nearSince = -1;
    const side = Math.cos(stand.facing()) < 0 ? -1 : 1;
    const r = rng();
    const gaze: Gaze = rng() < 0.5 ? 0 : rng() < 0.5 ? 1 : -1;
    // Us, the throne, the dark ahead, the letters underfoot, a flake going by.
    const at: V3 =
      r < 0.34 ? [between(rng, -0.6, 0.6), 0.75, 6]
      : r < 0.5 ? (p.on === "letter" ? seenFrom(stage.width * 0.66, stage.height * 0.6, 40) : seenFrom((stage.ink?.left ?? 0) + 100, stage.ink?.top ?? 0, 60))
      : r < 0.72 ? [side * 4, between(rng, 0.4, 1.6), between(rng, 0, 3)]
      : r < 0.86 ? [side * between(rng, 0.5, 1.1), 0.05, between(rng, 0.2, 0.9)]
      : [side * between(rng, -1, 2), between(rng, 1.6, 2.6), 1.6];
    const rest = calm(now) ? 2 : 1;
    stand.look(now, { at, gaze, tilt: rng() < 0.25 ? between(rng, -0.4, 0.4) : 0 }, (rng() < 0.3 ? between(rng, 260, 520) : between(rng, 800, 2700) * rest) / Math.max(0.3, restless));
  };

  const act = (now: number) => {
    if (stand.acting()) return;
    if (!greeted && now - born > 1500) {
      greeted = true;
      stand.act(now, "greet");
      later(now, 4200, 6200);
      return;
    }
    if (!greeted || now < nextAct || (pointer && now - pointer.at < 900)) return;
    if (stage && here().on === "throne" && now > restUntil && !(pointer && now - pointer.at < 6000)) {
      // Back to the title when nobody has called him for a while.
      const home = stage.first;
      fly(now, home, planFlight(rng, shortWay(here(), stage.perches[home], stage.unit), stand.facing(), stage.perches[home].yaw, stage.unit), false);
      return;
    }
    const open = IDLE.filter(([name]) => !recent.includes(name));
    let r = rng() * open.reduce((s, [, w]) => s + w, 0);
    const name = (open.find(([, w]) => (r -= w) <= 0) ?? open[0])[0];
    recent = [name, ...recent].slice(0, 3);
    stand.act(now, name);
    croaked = 0;
    // Sometimes one thing leads to the next.
    if (rng() < 0.28 && !calm(now)) later(now, 2400, 3200);
    else later(now, 5200, 12500);
  };

  const api: Director = {
    mode: () => mode,
    perch: here,
    stand: () => stand,
    progress: () => (flight ? clamp((clock - leapAt) / flight.ms, 0, 1) : -1),
    rounding: () => round,
    enter: (s) => {
      const moved = !stage || stage.perches.length !== s.perches.length || stage.unit !== s.unit || stage.width !== s.width || stage.first !== s.first;
      const was = stage ? here() : null;
      stage = s;
      if (!moved) return;
      perch = was ? Math.max(0, nearestPerch(s.perches, was.x, was.y)) : s.first;
      if (was && was.on !== s.perches[perch]?.on) perch = s.first;
      flight = null;
      hover = null;
      round = false;
      mode = "stand";
      stand = createStand(rng, here().yaw);
    },
    step: (now, dt) => {
      clock = now;
      if (born < 0) {
        born = now;
        later(now, 3000, 4500);
      }
      const p = here();
      let f: Frame;
      if (mode === "fly" && flight) {
        const t = now - leapAt;
        if (!leapt && t >= 0) {
          leapt = true;
          if (!flight.air) on.leap(p);
        }
        f = flightAt(flight, Math.min(t, flight.ms));
        if (t >= flight.ms) {
          if (flight.open && hand) {
            const [a, b] = [flightAt(flight, flight.ms - 16), f];
            melt(now, 260);
            hover = createHover(b, { x: (b.x - a.x) / 16, y: (b.y - a.y) / 16, z: (b.z - a.z) / 16 }, f.pose.yaw);
            flight = null;
            mode = "hover";
          } else if (flight.open) {
            const speed = { x: 0, y: 0, z: 0 };
            home(now, f, speed, f.x, f.y);
          } else landed(now);
        }
      } else if (mode === "hover" && hover && stage) {
        f = hover.step(dt, overHand(hand ?? hover.at()), stage.unit);
      } else {
        glance(now);
        act(now);
        f = { x: p.x, y: p.y, z: p.z, pose: stand.pose(now, dt), press: 0, speed: 0 };
        const name = stand.acting();
        if (name === "call" || name === "greet") {
          const beats = name === "call" ? [340, 740, 1160] : [520, 990];
          if (croaked < beats.length && stand.actMs(now) > beats[croaked]) {
            croaked++;
            on.croak();
          }
        } else croaked = 0;
      }
      if (fade) {
        const k = (now - fade.t0) / fade.ms;
        if (k >= 1) fade = null;
        else f = { ...f, pose: mixPose(fade.pose, f.pose, jerk(k)) };
      }
      last = f;
      return f;
    },
    busy: (now) => mode !== "stand" || fade !== null || stand.busy(now) || stand.free(now),
    nextIn: (now) => clamp(Math.min(stand.freeAt(), greeted ? nextAct : born + 1500) - now + 4, 16, 4000),
    watch: (now, at) => {
      pointer = at ? { ...at, at: now } : null;
      if (stage && at && Math.hypot(at.x - here().x, at.y - here().y) < stage.unit * 2.5) touched = now;
    },
    round: (now) => {
      if (!stage || mode !== "stand") return;
      const from = here();
      const others = stage.perches.map((p, i) => ({ p, i })).filter(({ p, i }) => i !== perch && p.on !== from.on);
      const pool = others.length ? others.slice(0, 2) : stage.perches.map((p, i) => ({ p, i })).filter(({ i }) => i !== perch);
      const to = from.on === "throne" ? { p: stage.perches[stage.first], i: stage.first } : pool.length ? pick(rng, pool as [typeof pool[0], ...typeof pool]) : { p: from, i: perch };
      fly(now, to.i, planFlight(rng, greatRound(stage, from, to.p), stand.facing(), to.p.yaw, stage.unit), true);
    },
    goTo: (now, x, y) => {
      if (!stage || mode !== "stand") return false;
      const next = nearestPerch(stage.perches, x, y);
      const q = stage.perches[next];
      if (!q || next === perch || Math.hypot(q.x - x, q.y - y) > stage.unit * 1.6) return false;
      fly(now, next, planFlight(rng, shortWay(here(), q, stage.unit), stand.facing(), q.yaw, stage.unit), false);
      return true;
    },
    hold: (now, x, y) => {
      if (!stage) return;
      hand = { x, y };
      if (mode !== "stand") return;
      const from = here();
      const u = stage.unit;
      const d = Math.hypot(x - from.x, y - from.y);
      const ms = clamp(420 + d * 1.0, 520, 1250);
      const goal = overHand({ x, y });
      const way = [{ ...from, t: 0 }, { x: from.x + (x - from.x) * 0.3, y: Math.min(from.y, goal.y) - u * 0.25 + (from.y - Math.min(from.y, goal.y)) * 0.4, z: 60, t: ms * 0.42 }, { ...goal, t: ms }];
      fly(now, perch, planFlight(rng, way, stand.facing(), x < from.x ? Math.PI + 0.5 : -0.5, u, { open: true }), false);
    },
    drag: (x, y) => {
      if (hand) hand = { x, y };
    },
    release: (now, x, y) => {
      const at = hand;
      hand = null;
      if (mode !== "hover" || !hover) return;
      const f = hover.at();
      home(now, f, hover.speed(), x ?? at?.x ?? f.x, y ?? at?.y ?? f.y);
    },
    act: (now, name) => {
      greeted = true;
      croaked = 9;
      stand.act(now, name);
      later(now, 7000, 10000);
    },
  };

  /** From the air down to the perch nearest to (x, y). */
  function home(now: number, from: Spot, speed: Spot, x: number, y: number): void {
    if (!stage) return;
    const next = Math.max(0, nearestPerch(stage.perches, x, y));
    const q = stage.perches[next];
    const u = stage.unit;
    const side = Math.sign(from.x - q.x) || 1;
    const d = Math.hypot(from.x - q.x, from.y - q.y);
    const ms = clamp(860 + d * 1.0, 1000, 1700);
    // Out to the side first, so he comes in along the perch and swings up onto it.
    const out = Math.max(u * 0.95, Math.abs(from.x - q.x) * 0.45);
    const way = [
      { x: from.x, y: from.y, z: from.z, t: 0 },
      { x: q.x + side * out, y: q.y + (from.y - q.y) * 0.3 + u * 0.12, z: 60, t: ms - 480 },
      { x: q.x, y: q.y, z: q.z, t: ms },
    ];
    hover = null;
    fly(now, next, planFlight(rng, way, last?.pose.yaw ?? 0, q.yaw, u, { air: speed }), false);
  }
  return api;
}
