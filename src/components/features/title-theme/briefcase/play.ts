/** What the case does: the weight of its lid, its latches, the hand on it, and the three things it does when touched. Pure: seconds and radians. */
import { clamp, lerp, smoothstep, type Point } from "../kit";
import type { BriefcaseParams } from "./params";
import { AJAR, apply, HZ, placeParts, REST, RIM, STAY, type Pose } from "./shape";
import { project, type View } from "./view";

export type Act = "peek" | "snap" | "temper" | "ball";
const CLICKS: readonly Act[] = ["snap", "temper", "ball"];
/** The light presses until it is shut tighter than it ever is. */
const TIGHT = 0.004;
const UP = 2.15;
/** The case can be pulled up by its lid this far, and turned this far on the table. */
const TIP = 0.15;
const TWIST = 0.34;
/** px of a sideways stroke on a phone that open the lid all the way. */
const STROKE = 150;

interface Loose {
  at: number;
  speed: number;
}
type Turned = { -readonly [K in keyof Pose]: Pose[K] } & { hasps: [number, number] };

/** The lid's angle at which its front edge is seen at `py` (px), at the case's own `x`. */
export function angleAt(view: View, pose: Pose, x: number, py: number): number {
  let [lo, hi] = [AJAR, 1.2];
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    const q = apply(placeParts({ ...pose, open: mid, pitch: 0 })[1], [x, RIM + 0.03, HZ]);
    if (project(view, q[0], q[1], q[2]).y > py) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export interface Play {
  readonly pose: Pose;
  readonly time: number;
  readonly glow: number;
  readonly beam: number;
  readonly day: number;
  readonly seams: number;
  readonly ball: number;
  readonly gust: number;
  readonly act: Act | null;
  room: (view: View, phone: boolean) => void;
  step: (dt: number) => void;
  /** Slept through this many seconds. */
  rest: (seconds: number) => void;
  near: (on: boolean) => boolean;
  grab: (x: number, y: number) => void;
  drag: (x: number, y: number) => void;
  drop: () => void;
  click: () => void;
  start: (act: Act) => void;
  busy: () => boolean;
  /** Seconds until it stirs by itself. */
  next: () => number;
}

export function createPlay(params: BriefcaseParams): Play {
  const pose: Turned = { ...REST, hasps: [0, 0] };
  let view: View | null = null;
  let phone = false;
  let time = 0;
  let speed = 0;
  let floor = AJAR;
  /** Where the case itself wants its lid, and how hard. */
  let will: { at: number; k: number; c: number } | null = null;
  let heavy = false;
  let hand: { x: number; from: Point; angle: number; off: number; yaw: number; want: number; pull: number; twist: number } | null = null;
  let act: { name: Act; t: number; done: Set<string>; shut: number } | null = null;
  let clicks = 0;
  let wait = params.first;
  let close = false;
  let warm = 0;
  let glow = 0.8;
  let seams = 0;
  let ball = 0;
  let gust = 0;
  let blown = 0;
  let day = 1;
  let shutFor = 1;
  const hasps: [Loose, Loose] = [{ at: 0, speed: 0 }, { at: 0, speed: 0 }];
  let up: [boolean, boolean] = [false, false];
  const pitch: Loose = { at: 0, speed: 0 };
  const roll: Loose = { at: 0, speed: 0 };
  const lift: Loose = { at: 0, speed: 0 };
  const grip: Loose = { at: 0, speed: 0 };

  /** A knock goes through the whole case. */
  function knock(strength: number): void {
    const s = Math.min(1.6, strength);
    roll.speed += (roll.speed >= 0 ? 1 : -1) * 0.16 * s;
    grip.speed += 3.4 * s;
    hasps.forEach((h, i) => (h.speed += (up[i] ? -5 : 3) * s));
    if (s > 0.25) blown += 0.5 * s;
  }

  function stepLid(dt: number): void {
    let force: number;
    if (hand) force = 300 * (Math.min(hand.want, STAY) - pose.open) - 30 * speed;
    else if (will) force = will.k * (will.at - pose.open) - will.c * speed;
    else force = -11 * Math.cos(pose.open) - (heavy ? 0.5 : 6.5) * speed;
    speed += force * dt;
    pose.open += speed * dt;
    if (pose.open < floor) {
      pose.open = floor;
      if (speed < -0.35) knock(-speed / 3.4);
      speed = speed < -0.5 ? -speed * 0.17 : 0;
      if (speed === 0) heavy = false;
    }
    if (pose.open > STAY) {
      pose.open = STAY;
      if (speed > 0.8) {
        // The stay holds: the case jumps with its lid.
        pitch.speed += speed * 0.17;
        knock(speed / 7);
      }
      speed = Math.min(0, -speed * 0.22);
    }
    shutFor = pose.open < floor + 0.004 ? shutFor + dt : 0;
  }

  function stepBody(dt: number): void {
    const want = hand ? hand.pull : 0;
    pitch.speed += (want > 0 ? 190 * (want - pitch.at) - 22 * pitch.speed : -7.5) * dt;
    pitch.at += pitch.speed * dt;
    if (pitch.at < 0) {
      if (pitch.speed < -0.12) knock(-pitch.speed * 0.8);
      pitch.at = 0;
      pitch.speed = pitch.speed < -0.12 ? -pitch.speed * 0.24 : 0;
    }
    roll.speed += (-1500 * roll.at - 19 * roll.speed) * dt;
    roll.at += roll.speed * dt;
    grip.speed += (-95 * Math.sin(grip.at + 0.02) - 2.6 * grip.speed) * dt;
    grip.at += grip.speed * dt;
    if (grip.at < 0) {
      grip.at = 0;
      grip.speed = grip.speed < -0.9 ? -grip.speed * 0.3 : 0;
    }
    hasps.forEach((h, i) => {
      h.speed += (up[i] ? 520 * (UP - h.at) - 24 * h.speed : -190 - 5 * h.speed) * dt;
      h.at += h.speed * dt;
      if (h.at < 0) {
        h.at = 0;
        h.speed = h.speed < -2 ? -h.speed * 0.2 : 0;
      }
    });
    if (hand) pose.yaw += (hand.twist - pose.yaw) * (1 - Math.exp(-dt * 11));
    [pose.pitch, pose.roll, pose.handle, pose.lift] = [pitch.at, roll.at, grip.at, lift.at];
    pose.hasps = [hasps[0].at, hasps[1].at];
  }

  /** Down with the lid, then one latch after the other. True once all is still. */
  function shut(): boolean {
    will = null;
    if (shutFor > 0.17) up[0] = false;
    if (shutFor > 0.29) up[1] = false;
    return shutFor > 0.6;
  }

  function stepAct(dt: number): void {
    if (!act) return;
    const a = act;
    a.t += dt;
    const t = a.t;
    const once = (key: string, at: number, what: () => void) => {
      if (t < at || a.done.has(key)) return;
      a.done.add(key);
      what();
    };
    let over = false;
    if (a.name === "peek") {
      const top = 0.115;
      if (t < 2.9) will = { at: t < 0.9 ? lerp(AJAR, top, smoothstep(0, 0.9, t)) : top + 0.007 * Math.sin((t - 0.9) * 3.4), k: 190, c: 27 };
      else over = shut();
    } else if (a.name === "snap") {
      once("left", 0, () => (up[0] = true));
      once("right", 0.13, () => (up[1] = true));
      if (t > 0.27 && t < 2.1) will = { at: 0.235 + 0.006 * Math.sin(t * 3), k: 150, c: 13 };
      else if (t >= 2.1) over = shut();
    } else if (a.name === "temper") {
      once("both", 0, () => (up = [true, true]));
      if (t > 0.1 && t < 0.42) will = { at: 0.2, k: 210, c: 17 };
      else if (t < 1.25) {
        will = null;
        once("slam", 0.42, () => {
          heavy = true;
          speed = -4.6;
        });
      } else if (t < 4.6) will = { at: lerp(AJAR, 0.43, smoothstep(1.25, 2.9, t)) + 0.006 * Math.sin(t * 2.6), k: 170, c: 26 };
      else over = shut();
    } else over = stepBall(t, dt, once);
    if (over) {
      act = null;
      floor = AJAR;
      will = null;
      wait = params.every;
    }
  }

  /** The light cannot get out: it presses through every needle hole, lifts the case and turns it, until the latches give way. */
  function stepBall(t: number, dt: number, once: (key: string, at: number, what: () => void) => void): boolean {
    const landed = 5.35;
    if (t < landed) {
      floor = TIGHT;
      will = { at: TIGHT, k: 260, c: 30 };
      up = [false, false];
      seams = smoothstep(0.1, 1.5, t) * (1 - smoothstep(5.05, landed, t));
      ball = smoothstep(0.35, 1.7, t) * (1 - smoothstep(4.9, landed, t));
      const shake = smoothstep(0.2, 1.1, t) * (1 - smoothstep(1.3, 1.9, t));
      roll.speed += shake * 34 * Math.sin(t * 71) * dt;
      grip.speed += shake * 22 * Math.max(0, Math.sin(t * 37)) * dt;
      lift.at = 0.075 * smoothstep(1.15, 1.95, t) * (1 - smoothstep(5.0, landed, t) ** 2);
      const u = clamp((t - 1.35) / 3.7, 0, 1);
      pose.yaw = lerp(turned, 0, Math.min(1, u * 1.4)) + Math.PI * 2 * (u * u * u * (u * (u * 6 - 15) + 10));
      return false;
    }
    once("down", landed, () => {
      [lift.at, pose.yaw, seams, ball] = [0, 0, 0, 0];
      knock(1);
    });
    once("free", landed + 0.42, () => (up = [true, true]));
    if (t < landed + 0.5) return false;
    floor = AJAR;
    if (t < landed + 2.1) {
      will = { at: STAY + 0.05, k: 120, c: 9 };
      return false;
    }
    if (t < landed + 2.2) heavy = true;
    return shut();
  }
  let turned = 0;

  function start(name: Act): void {
    if (act?.name === "ball") return;
    act = { name, t: 0, done: new Set(), shut: 0 };
    turned = pose.yaw;
    heavy = false;
    wait = params.every;
  }

  return {
    pose,
    get time() {
      return time;
    },
    get glow() {
      return glow * params.gold;
    },
    get beam() {
      return smoothstep(0.03, 0.17, pose.open) * params.gold;
    },
    get day() {
      return day;
    },
    get seams() {
      return seams;
    },
    get ball() {
      return ball * params.gold;
    },
    get gust() {
      return gust;
    },
    get act() {
      return act?.name ?? null;
    },
    room: (v, p) => ([view, phone] = [v, p]),
    step(dt) {
      time += dt;
      if (!act && !hand) {
        wait -= dt;
        if (wait <= 0) start("peek");
      }
      stepAct(dt);
      if (hand) up = hand.want > 0.07 ? [true, true] : up;
      else if (!act && (up[0] || up[1])) shut();
      stepLid(dt);
      stepBody(dt);
      warm += ((close || hand ? 1 : 0) - warm) * (1 - Math.exp(-dt * 6));
      const open = smoothstep(0.03, 0.3, pose.open);
      const want = 0.8 + 0.3 * warm + 0.3 * open + 0.05 * open * Math.sin(time * 2.3) + 0.03 * open * Math.sin(time * 5.1);
      glow += (want - glow) * (1 - Math.exp(-dt * 7));
      day += (1 - 0.2 * open - 0.28 * ball - day) * (1 - Math.exp(-dt * 5));
      gust += (blown - gust) * (1 - Math.exp(-dt * 2.4));
    },
    rest(seconds) {
      if (!act && !hand) wait = Math.max(0, wait - seconds);
    },
    near(on) {
      if (close === on) return false;
      close = on;
      return true;
    },
    grab(x, y) {
      if (!view || act?.name === "ball") return;
      const at = clamp((x - view.cx) / view.scale, -0.4, 0.4);
      const angle = pose.open;
      hand = { x: at, from: { x, y }, angle, off: angleAt(view, pose, at, y), yaw: pose.yaw, want: angle, pull: 0, twist: pose.yaw };
    },
    drag(x, y) {
      if (!hand || !view) return;
      const [dx, dy] = [x - hand.from.x, y - hand.from.y];
      if (Math.hypot(dx, dy) > 6 && act) {
        act = null;
        will = null;
        wait = params.every;
      }
      if (act) return;
      if (phone) {
        const pull = Math.abs(dx) / STROKE;
        hand.want = clamp(hand.angle + pull * (STAY - AJAR), AJAR, STAY + 0.25);
        hand.twist = clamp(hand.yaw + dx * 0.0011, -TWIST, TWIST);
      } else {
        // The edge that was taken stays under the hand.
        const to = angleAt(view, pose, hand.x, y);
        hand.want = Math.max(AJAR, hand.angle + to - hand.off);
        hand.twist = clamp(hand.yaw + (dx / view.scale) * 0.75, -TWIST, TWIST);
      }
      hand.pull = TIP * (1 - Math.exp(-Math.max(0, hand.want - STAY - 0.02) * 1.6));
    },
    drop() {
      if (!hand) return;
      // Thrown open or shut, it goes on by itself.
      heavy = speed < -2.2;
      hand = null;
      wait = params.every;
    },
    click() {
      if (act?.name === "ball") return;
      start(CLICKS[clicks++ % CLICKS.length]);
    },
    start,
    busy: () =>
      !!act || !!hand || speed !== 0 || pose.open > floor + 1e-4 || up[0] || up[1] || pitch.at > 0 || Math.abs(roll.at) > 4e-5 || Math.abs(roll.speed) > 2e-3 ||
      grip.at > 1e-3 || grip.speed !== 0 || hasps.some((h) => h.at > 0 || h.speed !== 0) || Math.abs((close ? 1 : 0) - warm) > 0.01 || Math.abs(1 - day) > 0.004 || Math.abs(0.8 + 0.3 * warm - glow) > 0.004,
    next: () => Math.max(0.03, wait),
  };
}
