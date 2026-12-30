/** Loose ink. Every drop knows where it is going: it falls, flies in an arc, or rises like rain, and all but the rain comes home to a letter's foot. */
import type { Pen } from "./pen";
import { clamp01, FOOT, mix, smooth, type Vec } from "./space";

export const GRAVITY = 980;

type Way = "fall" | "arc" | "gather" | "spray" | "rise";

export interface Drop {
  way: Way;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** Seconds since it started; negative = still waiting. */
  t: number;
  dur: number;
  from: Vec;
  to: Vec;
  phase: number;
  /** How much of a letter's ink it carries home. */
  share: number;
}

export interface Drops {
  list: Drop[];
  /** Falls from (x, y) with a start speed and lands at a letter's foot. */
  fall: (x: number, y: number, vy: number, r: number, home: Vec, wait?: number, share?: number) => void;
  /** One clean throw of `height` over `dur` seconds. */
  arc: (from: Vec, to: Vec, height: number, r: number, dur: number, wait?: number, share?: number) => void;
  gather: (from: Vec, to: Vec, r: number, dur: number, wait?: number) => void;
  /** Falls upwards. */
  rise: (x: number, y: number, r: number, wait: number) => void;
  /** A little crown of droplets where something landed. */
  spray: (x: number, y: number, strength: number, random: () => number) => void;
  /** Returns true while anything flies. `landed` hears every drop that comes home. */
  step: (dt: number, top: number, landed: (d: Drop) => void) => boolean;
  draw: (pen: Pen, time: number) => void;
}

const MOST = 260;
/** Arcs heavier than this are streams. */
const STREAM = 5.4;

export function createDrops(): Drops {
  const list: Drop[] = [];
  const add = (d: Partial<Drop> & { way: Way; x: number; y: number; r: number }) => {
    if (list.length >= MOST) return;
    list.push({ vx: 0, vy: 0, t: 0, dur: 1, from: { x: d.x, y: d.y }, to: { x: d.x, y: d.y }, phase: 0, share: 0, ...d });
  };
  const move = (d: Drop, x: number, y: number, dt: number) => {
    if (dt > 0) {
      d.vx = (x - d.x) / dt;
      d.vy = (y - d.y) / dt;
    }
    d.x = x;
    d.y = y;
  };
  /** Advances one drop; true = it is done. */
  const step = (d: Drop, dt: number, top: number): boolean => {
    d.t += dt;
    if (d.t < 0) return false;
    const u = clamp01(d.t / d.dur);
    switch (d.way) {
      case "fall": {
        d.vy += GRAVITY * dt;
        const k = smooth(0, 1, u);
        const x = mix(d.from.x, d.to.x, k * u);
        d.vx = dt > 0 ? (x - d.x) / dt : 0;
        d.x = x;
        d.y += d.vy * dt;
        return d.y >= d.to.y;
      }
      case "arc":
        move(d, mix(d.from.x, d.to.x, u), mix(d.from.y, d.to.y, u) - d.phase * 4 * u * (1 - u), dt);
        return u >= 1;
      case "gather": {
        const k = u * u * (1.6 - 0.6 * u);
        const swirl = Math.sin(u * Math.PI) * d.phase;
        const [dx, dy] = [d.to.x - d.from.x, d.to.y - d.from.y];
        const l = Math.hypot(dx, dy) || 1;
        move(d, d.from.x + dx * k - (dy / l) * swirl, d.from.y + dy * k + (dx / l) * swirl, dt);
        return u >= 1;
      }
      case "spray":
        d.vy += GRAVITY * 0.9 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        return u >= 1 || d.y > FOOT + 6;
      case "rise":
        // Rain the wrong way up, leaning like the storm's own.
        d.vy -= (420 + d.phase * 900) * dt;
        d.vx = d.vy * 0.24;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        return d.y < top - 40;
    }
  };
  return {
    list,
    fall: (x, y, vy, r, home, wait = 0, share = 0) => {
      const drop = Math.max(8, home.y - y);
      const dur = (Math.sqrt(vy * vy + 2 * GRAVITY * drop) - vy) / GRAVITY;
      add({ way: "fall", x, y, vy, r, t: -wait, dur, to: { x: home.x, y: Math.max(home.y, y + 6) }, share });
    },
    arc: (from, to, height, r, dur, wait = 0, share = 0) => add({ way: "arc", ...from, r, to, dur, t: -wait, phase: height, share }),
    gather: (from, to, r, dur, wait = 0) => add({ way: "gather", ...from, r, to, dur, t: -wait, phase: Math.abs(from.x % 7) * 9 - 26 }),
    rise: (x, y, r, wait) => add({ way: "rise", x, y, r, t: -wait, phase: Math.abs((x * 7.3) % 5) / 5 }),
    spray: (x, y, strength, random) => {
      const n = 2 + Math.round(strength * 2);
      for (let i = 0; i < n; i++) {
        const side = (i + 0.5) / n - 0.5 + (random() - 0.5) * 0.3;
        add({ way: "spray", x: x + side * 5, y: y - 2, r: (1.1 + random() * 1.5) * (0.7 + strength * 0.5), vx: side * 190, vy: -(90 + random() * 130) * (0.6 + strength * 0.5), dur: 0.5 });
      }
    },
    step: (dt, top, landed) => {
      for (let i = list.length - 1; i >= 0; i--) {
        const d = list[i];
        if (!step(d, dt, top)) continue;
        list[i] = list[list.length - 1];
        list.pop();
        if (d.way !== "spray" && d.way !== "rise") landed(d);
      }
      return list.length > 0;
    },
    draw: (pen, time) => {
      for (const d of list) {
        if (d.t < 0) continue;
        const v = Math.hypot(d.vx, d.vy);
        let r = d.r * Math.min(1, 0.35 + d.t * 9);
        let stretch = 1 + Math.min(1.5, v / 620);
        if (d.way === "spray") r *= 1 - (d.t / d.dur) ** 3;
        else if (d.way === "rise") stretch = 1 + Math.min(5.5, v / 130);
        if (d.way === "arc" && d.r > STREAM) {
          // A heavy throw drags a whole stream after it, thinning to where it left.
          const u = Math.min(1, d.t / d.dur);
          let [px, py, pr] = [d.x, d.y, d.r * 0.86];
          for (let i = 1; i <= 11; i++) {
            const s = u - i * 0.034;
            if (s < 0) break;
            const [x, y] = [mix(d.from.x, d.to.x, s), mix(d.from.y, d.to.y, s) - d.phase * 4 * s * (1 - s)];
            const q = d.r * 0.86 * (1 - i / 11.5) ** 1.15 * (1 + 0.16 * Math.sin(i * 1.9 - time * 22));
            pen.seg(px, py, pr, x, y, q);
            [px, py, pr] = [x, y, q];
          }
          stretch = 1;
        }
        pen.bead(d.x, d.y, r, d.vx, d.vy, stretch);
      }
    },
  };
}
