/** A folded sheet afloat: the water under it is the only thing that moves it, unless a hand has it. Pure. */
import { bankY, project, type Brook } from "./brook";
import { flowAt, type Current, type Flow } from "./current";
import { foldingAt, KEEL, openingAt } from "./fold";
import { heightAt, press, type Pool } from "./waves";
import { clamp, smoothstep, type Point } from "../kit";

export interface Boat {
  /** Middle of the hull. */
  x: number;
  d: number;
  /** Height of its waterline over still water, px. */
  h: number;
  vx: number;
  vd: number;
  vh: number;
  /** Heading (0 = along the stream), and rocking: bow up, near side up. Radians. */
  yaw: number;
  pitch: number;
  roll: number;
  wy: number;
  wp: number;
  wr: number;
  unit: number;
  /** Which paper: index into PAPERS. */
  paper: number;
  /** 0 dry .. 1 the glue of the folds gives. */
  wet: number;
  mode: "afloat" | "held" | "falling-page" | "folding" | "opening" | "page";
  /** Seconds in this mode. */
  t: number;
  /** The hand: where the waterline is wanted. */
  hand: { x: number; d: number; h: number };
  /** Something for the surface: how hard it came down this step (px/s), 0 if not. */
  hit: number;
  /** Out of the water: the next touch is a landing. */
  air: boolean;
  /** Seconds it has hung on a letter, and which way along itself it will slip off. */
  hung: number;
  slip: 1 | -1;
  gone: boolean;
}

/** Along the hull, in units: contact circles (offset, radius) and the places where the current takes hold. */
const HULL: readonly (readonly [number, number])[] = [-0.75, -0.6, -0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45, 0.6, 0.75].map((r) => [r, 0.05 + 0.27 * (1 - (r / 0.8) ** 2)] as const);
const HOLD: readonly number[] = [-0.6, -0.3, 0, 0.3, 0.6];
/** How deep it sits: dry, soaked (units over the keel). */
export const DRAUGHT = { dry: 0.09, wet: 0.24 };
const GRAVITY = 1500;
export const HALF_LONG = 0.8;

export function createBoat(o: Partial<Boat> & Pick<Boat, "x" | "d" | "unit">): Boat {
  return { h: 0, vx: 0, vd: 0, vh: 0, yaw: 0, pitch: 0, roll: 0, wy: 0, wp: 0, wr: 0, paper: 0, wet: 0, mode: "afloat", t: 0, hand: { x: o.x, d: o.d, h: 0 }, hit: 0, air: false, hung: 0, slip: 1, gone: false, ...o };
}

export const draught = (b: Boat): number => (DRAUGHT.dry + (DRAUGHT.wet - DRAUGHT.dry) * b.wet * b.wet) * b.unit;
export const afloat = (b: Boat): boolean => b.mode === "afloat" || b.mode === "opening" || b.mode === "page";

const flow: Flow = { x: 0, d: 0 };

export interface Water {
  brook: Brook;
  current: Current;
  pool: Pool;
  time: number;
}

/** The surface under a point: the grid, and the small chop the grid does not carry. */
export function surfaceAt(w: Water, X: number, d: number): number {
  const u = w.brook.unit;
  const chop = Math.sin(X / (u * 0.62) - w.time * 2.3 + d * 0.011) * 0.55 + Math.sin(X / (u * 0.37) + d / (u * 0.5) - w.time * 3.1) * 0.3 + Math.sin(d / (u * 0.29) - X / (u * 0.9) + w.time * 1.7) * 0.25;
  return heightAt(w.pool, X, d) + chop * u * 0.038;
}

const spring = (x: number, v: number, to: number, hz: number, zeta: number, dt: number): number => {
  const k = 2 * Math.PI * hz;
  return v + (k * k * (to - x) - 2 * zeta * k * v) * dt;
};

function drift(b: Boat, w: Water, dt: number): void {
  const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
  const soft = b.mode === "page" ? 0.6 : 1;
  const [along, across] = [0.62 * soft, 0.3 * soft];
  const small = Math.sqrt(b.unit / 104);
  let [ax, ad, turn] = [0, 0, 0];
  for (const r of HOLD) {
    const [px, pd] = [b.x + c * r * b.unit, b.d + s * r * b.unit];
    flowAt(w.current, w.brook, px, pd, flow);
    const rx = flow.x - (b.vx - s * b.wy * r * b.unit);
    const rd = flow.d - (b.vd + c * b.wy * r * b.unit);
    const [a, q] = [(rx * c + rd * s) / (along * small), (-rx * s + rd * c) / (across * small)];
    ax += a * c - q * s;
    ad += a * s + q * c;
    turn += (r * q) / (0.34 * b.unit);
  }
  const n = HOLD.length;
  // Hung on a letter, the water piles up behind it until it slips off along itself.
  b.hung = Math.hypot(b.vx, b.vd) < w.brook.speed * 0.25 ? b.hung + dt : Math.max(0, b.hung - dt * 1.5);
  const slip = b.slip * w.brook.speed * (smoothstep(0.4, 2.2, b.hung) * 1.5 + 0.8 * Math.max(0, b.hung - 2.2));
  b.vx += (ax / n + slip * c) * dt;
  b.vd += (ad / n + slip * s) * dt;
  b.wy += (turn / n - b.wy * 0.5) * dt;
}

/** Pushes the hull off the letters and the banks: a knock turns it, it never passes through. */
function knock(b: Boat, w: Water): void {
  const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
  const heavy = 0.32 * b.unit * b.unit;
  const at = (r: number) => ({ x: b.x + c * r * b.unit, d: b.d + s * r * b.unit });
  const push = (r: number, nx: number, nd: number, deep: number, bounce: number) => {
    b.x += nx * deep;
    b.d += nd * deep;
    const [rx, rd] = [c * r * b.unit, s * r * b.unit];
    const speed = (b.vx - b.wy * rd) * nx + (b.vd + b.wy * rx) * nd;
    if (speed >= 0) return;
    const arm = rx * nd - rd * nx;
    const j = (-(1 + bounce) * speed) / (1 + (arm * arm) / heavy);
    b.vx += j * nx;
    b.vd += j * nd;
    b.wy += (j * arm) / heavy;
    // The knock runs through the paper: the side that touched dips.
    b.wp += clamp(j * 0.012 * Math.sign(r || 1), -0.5, 0.5);
    b.wr += clamp(j * 0.014 * (nd > 0 ? 1 : -1), -0.6, 0.6);
  };
  for (const [r, size] of HULL) {
    for (const leg of w.current.legs) {
      const p = at(r);
      const [dx, dd] = [p.x - leg.x, p.d];
      const far = Math.hypot(dx, dd) || 0.01;
      const deep = leg.r + size * b.unit - far;
      if (deep <= 0) continue;
      push(r, dx / far, dd / far, deep * 0.4, 0.18);
      if (b.hung < 0.2 && r !== 0) b.slip = r > 0 ? -1 : 1;
    }
    const p = at(r);
    const screen = project(w.brook, p.x, 0, p.d);
    const over = screen.y + size * b.unit * 0.2 + (w.brook.phone ? 1 : 5) - bankY(w.brook, screen.x);
    if (over > 0) push(r, 0, -1, Math.min(over, 40) * 0.3, 0);
    const back = w.brook.far * 0.42 - p.d;
    if (back > 0) push(r, 0, 1, Math.min(back, 30) * 0.12, 0);
  }
}

/** Two hulls nudge each other apart. */
export function shoulder(a: Boat, b: Boat): void {
  if (Math.hypot(a.x - b.x, a.d - b.d) > (a.unit + b.unit) * HALF_LONG) return;
  for (const [ra, sa] of HULL)
    for (const [rb, sb] of HULL) {
      const [ax, ad] = [a.x + Math.cos(a.yaw) * ra * a.unit, a.d + Math.sin(a.yaw) * ra * a.unit];
      const [bx, bd] = [b.x + Math.cos(b.yaw) * rb * b.unit, b.d + Math.sin(b.yaw) * rb * b.unit];
      const far = Math.hypot(ax - bx, ad - bd) || 0.01;
      const deep = sa * a.unit + sb * b.unit - far;
      if (deep <= 0) continue;
      const [nx, nd] = [(ax - bx) / far, (ad - bd) / far];
      const k = Math.min(deep, 12) * 0.25;
      a.x += nx * k;
      a.d += nd * k;
      b.x -= nx * k;
      b.d -= nd * k;
      a.vx += nx * k * 3;
      a.vd += nd * k * 3;
      b.vx -= nx * k * 3;
      b.vd -= nd * k * 3;
      a.wy += (Math.cos(a.yaw) * ra * nd - Math.sin(a.yaw) * ra * nx) * k * 0.06;
      b.wy -= (Math.cos(b.yaw) * rb * nd - Math.sin(b.yaw) * rb * nx) * k * 0.06;
    }
}

/** Heave, pitch and roll from the real surface under bow, stern and both sides. */
function rock(b: Boat, w: Water, dt: number): void {
  const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
  const u = b.unit;
  const surface = (r: number, q: number) => surfaceAt(w, b.x + (c * r - s * q) * u, b.d + (s * r + c * q) * u);
  const [bow, stern, near, away] = [surface(0.55, 0), surface(-0.55, 0), surface(0, 0.28), surface(0, -0.28)];
  const level = (bow + stern + near + away) / 4;
  const beat = 1.5 * Math.sqrt(104 / u) * (1 - 0.3 * b.wet);
  if (b.h > level + u * 0.05) {
    b.air = true;
    b.vh -= GRAVITY * dt * (b.mode === "afloat" ? 1 : 0.7);
    b.wp += -b.pitch * 9 * dt;
    b.wr += -b.roll * 9 * dt;
  } else {
    if (b.air) {
      // Paper gives most of its fall to the water at once.
      b.air = false;
      if (b.vh < -90) b.hit = -b.vh;
      b.vh *= 0.5;
    }
    b.vh = spring(b.h, b.vh, level, beat, 0.3, dt);
    b.wp = spring(b.pitch, b.wp, clamp((bow - stern) / (1.1 * u), -0.5, 0.5), beat * 0.86, 0.17, dt);
    b.wr = spring(b.roll, b.wr, clamp((near - away) / (0.56 * u), -0.6, 0.6), beat * 1.06, 0.15, dt);
  }
  b.h += b.vh * dt;
  b.pitch = clamp(b.pitch + b.wp * dt, -0.7, 0.7);
  b.roll = clamp(b.roll + b.wr * dt, -0.8, 0.8);
}

function carried(b: Boat, dt: number): void {
  const [ox, od] = [b.vx, b.vd];
  b.vx = spring(b.x, b.vx, b.hand.x, 4.2, 0.95, dt);
  b.vd = spring(b.d, b.vd, b.hand.d, 4.2, 0.95, dt);
  b.vh = spring(b.h, b.vh, b.hand.h, 3.4, 0.8, dt);
  // It hangs from the hand by its sail and swings behind it.
  const [ax, ad] = [(b.vx - ox) / dt, (b.vd - od) / dt];
  const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
  b.wp += ((ax * c + ad * s) * 0.0011 - b.pitch * 70 - b.wp * 4.5) * dt * 1.4;
  b.wr += (-(ad * c - ax * s) * 0.0011 - b.roll * 70 - b.wr * 4.5) * dt * 1.4;
  b.wy += (-b.wy * 2.4 + b.vx * 0.002) * dt;
}

/** One step, at most 1/60 s. The surface is pressed where the hull moves through it. */
export function stepBoat(b: Boat, w: Water, dt: number): void {
  b.t += dt;
  b.hit = 0;
  if (b.mode === "held") carried(b, dt);
  else if (b.mode === "folding") {
    // Turned over in the air by its own folds, sinking slowly, then let go.
    b.vh = spring(b.h, b.vh, b.hand.h * (1 - 0.38 * smoothstep(0.9, 1.8, b.t)), 1.1, 0.9, dt);
    b.h += b.vh * dt;
    b.wp = spring(b.pitch, b.wp, 0, 1.6, 0.3, dt);
    b.wr = spring(b.roll, b.wr, 0, 1.4, 0.35, dt);
    if (foldingAt(b.t).done) enter(b, "afloat");
  } else if (b.mode !== "falling-page") {
    if (b.h < 6) {
      drift(b, w, dt);
      knock(b, w);
      stirSurface(b, w, dt);
    }
    rock(b, w, dt);
  }
  if (b.mode === "opening" && openingAt(b.t).done) enter(b, "page");
  if (b.mode === "held") b.h += b.vh * dt;
  if (b.mode === "held" || b.mode === "folding") {
    b.pitch = clamp(b.pitch + b.wp * dt, -0.9, 0.9);
    b.roll = clamp(b.roll + b.wr * dt, -0.9, 0.9);
  }
  b.x += b.vx * dt;
  b.d += b.vd * dt;
  b.yaw += b.wy * dt;
}

export function enter(b: Boat, mode: Boat["mode"]): void {
  b.mode = mode;
  b.t = 0;
}

/** The bow lifts a little water before it and the stern leaves a hollow, as fast as it moves against the stream. */
function stirSurface(b: Boat, w: Water, dt: number): void {
  const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
  flowAt(w.current, w.brook, b.x, b.d, flow);
  const [rx, rd] = [b.vx - flow.x, b.vd - flow.d];
  const speed = Math.hypot(rx, rd);
  const r = b.unit * 0.17;
  if (speed > 9) {
    const [nx, nd] = [rx / speed, rd / speed];
    const reach = b.unit * (0.22 + 0.36 * Math.abs(nx * c + nd * s));
    const k = Math.min(speed, 160) * dt * 9;
    press(w.pool, b.x + nx * reach, b.d + nd * reach, r, k);
    press(w.pool, b.x - nx * reach, b.d - nd * reach, r, -k);
  }
  const bob = clamp(b.vh, -60, 60) * dt * 7 + clamp(b.wr * b.unit * 0.3, -40, 40) * dt * 2;
  if (Math.abs(bob) > 0.7) press(w.pool, b.x, b.d, b.unit * 0.3, bob);
}

/** Soaks: slowly in the rain, faster when it is splashed. */
export function soak(b: Boat, dt: number, rain: number, seconds: number): void {
  if (b.mode !== "afloat") return;
  b.wet = Math.min(1, b.wet + (dt / seconds) * (0.7 + 0.5 * rain));
}

/** Where the body's origin (the sail's tip in body space) goes so that the hull sits at its draught. */
export const bodyHeight = (b: Boat): number => b.h - draught(b) - KEEL * b.unit;

/** The boat's outline on the screen, for the hand. */
export function touches(b: Boat, brook: Brook, p: Point, more = 6): boolean {
  const mid = project(brook, b.x, b.h + b.unit * 0.18, b.d);
  const u = b.unit * mid.s;
  const wide = u * (0.32 + 0.56 * Math.abs(Math.cos(b.yaw))) + more;
  const tall = u * (0.32 + 0.1 * Math.abs(Math.sin(b.yaw))) + more;
  return Math.abs(p.x - mid.x) < wide && Math.abs(p.y - mid.y) < tall;
}

/** How soft the paper has gone, for the drawing. */
export const sag = (b: Boat): number => smoothstep(0.35, 1, b.wet);
