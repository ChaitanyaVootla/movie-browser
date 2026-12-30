/** Three arrows taking turns in the title: shot in, quivering, shaken loose, gone. Pure. */
import { clamp, stepSpring, type Spring } from "../kit";
import type { ArrowScene } from "./layout";

export type Phase = "away" | "fly" | "stuck" | "drop";
export interface Shaft {
  phase: Phase;
  slot: number;
  t: number;
  /** Deflection at the nock while it is stuck, px. */
  flex: Spring;
  /** Seconds until it lets go of the letter. */
  loose: number;
  /** While it flies: how far the point still is from the letter. */
  gap: number;
  /** While it falls: the hole end, its direction, and their speeds. */
  x: number;
  y: number;
  rot: number;
  vx: number;
  vy: number;
  spin: number;
}
export interface Volley {
  shafts: Shaft[];
  /** The holes: 1 = fresh, 0 = never hit. */
  scars: number[];
  /** Seconds each hole has been empty. */
  empty: number[];
}
const QUIVER_HZ = 8.2;
const QUIVER_ZETA = 0.034;
/** The last stretch is all one sees of it, in shaft lengths. */
export const FLY_FROM = 0.66;
const SPEED = 10.5;
const GRAVITY = 2000;
/** How long it hangs by its point before it is out. */
const TEAR_S = 0.2;

const away = (): Shaft => ({ phase: "away", slot: -1, t: 0, flex: { x: 0, v: 0 }, loose: Infinity, gap: 0, x: 0, y: 0, rot: 0, vx: 0, vy: 0, spin: 0 });
export function createVolley(): Volley {
  const first = { ...away(), phase: "stuck" as const, slot: 0 };
  return { shafts: [first, away(), away()], scars: [1, 0, 0], empty: [0, 0, 0] };
}
/** Sets a shaft quivering with this much play at the nock. */
export const pluck = (s: Shaft, px: number): void => {
  s.flex.v += px * Math.PI * 2 * QUIVER_HZ;
};
/** Another arrow. False when all three are still on their way in or out. */
export function shoot(v: Volley): boolean {
  const next = v.shafts.find((s) => s.phase === "away");
  const taken = new Set(v.shafts.filter((s) => s.phase === "stuck" || s.phase === "fly").map((s) => s.slot));
  const free = v.scars.map((_, i) => i).filter((i) => !taken.has(i));
  if (!next || !free.length) return false;
  const last = Math.max(...v.shafts.map((s) => s.slot));
  const slot = free.find((i) => i > last) ?? free[0];
  Object.assign(next, away(), { phase: "fly", slot, gap: FLY_FROM });
  return true;
}

export interface VolleyStep {
  moving: boolean;
  /** Slots hit in this step. */
  hits: number[];
}
export function stepVolley(v: Volley, dt: number, scene: ArrowScene): VolleyStep {
  const hits: number[] = [];
  let moving = false;
  const L = scene.length;
  for (const s of v.shafts) {
    if (s.phase === "away") continue;
    s.t += dt;
    const slot = scene.slots[s.slot];
    if (s.phase === "fly") {
      moving = true;
      s.gap -= SPEED * dt;
      if (s.gap > 0) continue;
      Object.assign(s, { phase: "stuck", t: 0, gap: 0, loose: Infinity });
      s.flex = { x: 0, v: 0 };
      pluck(s, L * 0.075);
      hits.push(s.slot);
      v.scars[s.slot] = 1;
      for (const o of v.shafts) {
        if (o === s || o.phase !== "stuck") continue;
        pluck(o, -L * 0.022);
        o.loose = Math.min(o.loose, 0.95);
      }
    } else if (s.phase === "stuck") {
      v.empty[s.slot] = 0;
      for (let i = 0; i < 4; i++) stepSpring(s.flex, 0, dt / 4, QUIVER_HZ, QUIVER_ZETA);
      s.flex.x = clamp(s.flex.x, -L * 0.14, L * 0.14);
      if (Math.abs(s.flex.x) > 0.12 || Math.abs(s.flex.v) > 5) moving = true;
      else s.flex = { x: 0, v: 0 };
      if (s.loose === Infinity) continue;
      moving = true;
      s.loose -= dt;
      if (s.loose <= 0) Object.assign(s, { phase: "drop", t: 0, x: slot.x, y: slot.y, rot: slot.angle, vx: 0, vy: 0, spin: s.flex.v / L * 0.2 });
    } else {
      moving = true;
      const hanging = s.t < TEAR_S;
      if (hanging) {
        // It pivots on its point, its tail going down, and draws itself out.
        s.spin += ((1.5 * GRAVITY * Math.cos(s.rot)) / L) * dt;
        s.x += Math.cos(s.rot) * L * 0.35 * dt;
        s.y += Math.sin(s.rot) * L * 0.35 * dt;
        s.vx = -Math.sin(s.rot) * s.spin * L * 0.5 + 70;
        s.vy = Math.cos(s.rot) * s.spin * L * 0.5;
        s.rot += s.spin * dt;
      } else {
        // Then it turns about its middle.
        const h = L * 0.5;
        const mx = s.x + Math.cos(s.rot) * h + s.vx * dt;
        const my = s.y + Math.sin(s.rot) * h + s.vy * dt;
        s.vy += GRAVITY * dt;
        s.spin *= Math.exp(-1.2 * dt);
        s.rot += s.spin * dt;
        s.x = mx - Math.cos(s.rot) * h;
        s.y = my - Math.sin(s.rot) * h;
      }
      if (s.y + Math.sin(s.rot) * L * 0.5 > scene.floor + L * 0.2) Object.assign(s, away());
    }
  }
  // An empty hole closes up after a while: the title is as it was.
  for (let i = 0; i < v.scars.length; i++) {
    if (v.scars[i] <= 0 || v.shafts.some((s) => s.slot === i && s.phase === "stuck")) continue;
    moving = true;
    v.empty[i] += dt;
    if (v.empty[i] > 1.4) v.scars[i] = Math.max(0, v.scars[i] - dt / 1.1);
  }
  return { moving, hits };
}

/** How visible a fallen arrow still is: it sinks into the undergrowth. */
export function dropOpacity(s: Shaft, scene: ArrowScene): number {
  const mid = s.y + Math.sin(s.rot) * scene.length * 0.5;
  return clamp((scene.floor + scene.length * 0.12 - mid) / (scene.length * 0.42), 0, 1);
}
/** A hand passing a stuck arrow: `along` 0 at the letter, 1 at the nock; `across` the speed square to the shaft. */
export function brushShaft(s: Shaft, near: number, along: number, across: number, L: number): void {
  if (s.phase !== "stuck") return;
  const lever = clamp(along, 0.1, 1);
  s.flex.v = clamp(s.flex.v + clamp(across, -1400, 1400) * 0.24 * near * lever, -L * 3.4, L * 3.4);
}
