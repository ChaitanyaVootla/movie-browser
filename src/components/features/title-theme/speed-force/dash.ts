/** He runs: one pass over a path, from the held breath to the last spark. */
import { clamp, inflateRect, rectContains, smoothstep, type Rng } from "../kit";
import { BODY } from "./body";
import { drawnTrack } from "./hold";
import { pathAt, runAt, runSeconds, type RunPath } from "./path";
import type { Body, Frame } from "./renderer";
import type { Scene } from "./scene";
import type { Segments } from "./segments";
import { addSparks, bodyLight, burnStreaks, wornLightning, type Spark, type Worn } from "./trails";

/** Seconds: the held breath, and how long the air takes to settle after he is home. */
export const BREATH = 0.2;
const SETTLE = 1.6;
/** His height on screen in front of a 500 px title, px. */
const TALL = 122;
/** Brightness of the standing trail and of the letters at rest. */
export const TRAIL = 0.62;
export const LETTERS = 0.74;

export interface Dash {
  path: RunPath;
  /** Seconds into the run, from -BREATH. */
  t: number;
  /** Seconds since he got home; negative = he is still running. */
  home: number;
  /** The other one is after him: red lightning, yellow suit. */
  chased: boolean;
  salt: number;
  saltAt: number;
  /** His lightning, and the other one's. */
  worn: readonly [Worn, Worn];
}
export const newDash = (path: RunPath, chased: boolean, breath = BREATH): Dash => ({ path, t: -breath, home: -1, chased, salt: 1, saltAt: 0, worn: [{ x: 0, y: 0, kept: null }, { x: 0, y: 0, kept: null }] });

export interface DashView {
  frame: Partial<Frame>;
  bodies: Body[];
  /** He got home in this frame. */
  arrived: boolean;
  /** The resting arcs' brightness while he runs. */
  hush: number;
  over: boolean;
}

/** His body and up to four fading exposures of it along the way. */
function bodiesAt(p: RunPath, at: number, k: number, alpha: number, other: number): Body[] {
  const out: Body[] = [];
  const size = (TALL * k) / BODY.tall;
  for (let i = 4; i >= 0; i--) {
    const d = at - i * 30 * k;
    if (d < 0) continue;
    const [a, b, c] = [pathAt(p, d - 6), pathAt(p, d + 6), pathAt(p, d)];
    // Round the ends of the title he runs away from the eye: the turn shows in his length, not in a tilt.
    const onRing = d > Math.max(p.drawnTo, 0) + 60 * k && d < p.exitFrom;
    let [dx, dy] = [(b.x - a.x) / 12, ((b.y - a.y) / 12) * (onRing ? 0.35 : 0.62)];
    const l = Math.hypot(dx, dy) || 1;
    const long = clamp(l, 0.3, 1);
    [dx, dy] = [dx / l, dy / l];
    const flip = dx < 0 ? -1 : 1;
    const [w, h] = [BODY.width * size * c.scale * long, BODY.height * size * c.scale];
    const near = 1 - smoothstep(p.length - 160 * k, p.length, d);
    out.push({ x: c.x, y: c.y, ax: dx * w, ay: dy * w, bx: -dy * flip * h, by: dx * flip * h, alpha: alpha * near * (i ? 0.2 * (1 - i / 5) : 0.95), depth: c.depth, light: 1.15, other });
  }
  return out;
}

/** `rest` is the standing trail's own path: the end of every run lies on it. */
export function stepDash(d: Dash, s: Scene, rest: RunPath, live: Segments, sparks: Spark[], rng: Rng, dt: number, clock: number): DashView {
  const { path: p } = d;
  const { k } = s;
  const tall = TALL * k;
  d.t += dt;
  const total = runSeconds(p, s.ink.width);
  const t = clamp(d.t / total, 0, 1);
  const at = runAt(p, t);
  if (clock > d.saltAt) {
    d.saltAt = clock + 0.04;
    d.salt = Math.floor(rng() * 1e6);
  }
  const bodies: Body[] = [];
  let wind: Frame["wind"] = [0, 0, 0, 0];
  let arrived = false;
  if (d.t > 0 && t < 1) {
    const here = pathAt(p, at);
    if (d.chased) {
      const gap = (300 + 260 * t) * k;
      const there = at - gap;
      const alpha = smoothstep(0, 60 * k, there) * (1 - smoothstep(p.exitFrom - 60 * k, p.exitFrom + 240 * k, at));
      if (alpha > 0.02) {
        const him = { s: there, tall };
        const c = pathAt(p, there);
        burnStreaks(live, p, him, 420 * k, 0.8 * alpha, k, 1);
        wornLightning(d.worn[1], live, p, him, d.salt + 77, clock + 5, 1.7 * alpha, k, s.floor, 1);
        bodyLight(live, c.x, c.y, tall * c.scale, c.depth, 0.6 * alpha);
        bodies.push(...bodiesAt(p, there, k, alpha, 1));
      }
    }
    const me = { s: at, tall };
    bodies.push(...bodiesAt(p, at, k, 1, 0));
    burnStreaks(live, p, me, 900 * k, 0.8, k);
    wornLightning(d.worn[0], live, p, me, d.salt, clock, 1.15, k, s.floor);
    bodyLight(live, here.x, here.y, tall * here.scale, here.depth, 1.5);
    const ahead = pathAt(p, at + 8);
    const v = (p.length / total) * 0.9;
    wind = [here.x, here.y, ((ahead.x - here.x) / 8) * v, ((ahead.y - here.y) / 8) * v];
    if (rectContains(inflateRect(s.ink, 24 * k), here.x, here.y)) addSparks(sparks, rng, rng() < 0.7 ? 2 : 1, here.x, here.y + 10 * k, wind[2] * 0.22, -40 * k, 190 * k);
  } else if (d.t > 0) {
    arrived = d.home < 0;
    d.home = arrived ? 0 : d.home + dt;
    if (arrived) addSparks(sparks, rng, 16, s.ear.x - s.ear.r, s.ear.y, -260 * k, 0, 260 * k);
    // The dead streaks hang for a moment where he went.
    const after = Math.exp(-d.home / 0.16);
    if (after > 0.03) burnStreaks(live, p, { s: p.length, tall }, 900 * k, 0.8 * after, k);
  }
  const running = d.home < 0;
  const back = Math.max(0, d.home);
  const struck = running ? 0 : Math.exp(-back / 0.32);
  if (p.drawnTo > 0) drawnTrack(live, p, at, running ? 1 : Math.exp(-back / 0.2), d.salt, clock, k);

  // The standing trail goes out when he starts and is drawn again under his feet on the way home.
  const gone = smoothstep(-BREATH, 0.05, d.t);
  const onTrail = at - (p.length - rest.length);
  const homeward = running && at > p.trailFrom;
  const gain = !running ? TRAIL + 1.9 * struck : homeward ? 1.25 : TRAIL * (1 - gone);
  const dark = smoothstep(-BREATH, 0.1, d.t) * (running ? 1 : Math.exp(-Math.max(0, back - 0.1) / 0.4));
  // First thing: he comes out of the emblem when the path starts there.
  const burst = p.drawnTo > 0 ? Math.exp(-Math.max(0, d.t) / 0.16) * smoothstep(-0.08, 0, d.t) : 0;
  return {
    arrived,
    bodies,
    hush: running ? 1 - gone : 1,
    over: !running && back > SETTLE,
    frame: {
      trail: { gain, head: homeward ? onTrail : 1e6, pulseAt: rest.length - (back / 0.17) * (rest.length - rest.trailFrom), pulse: running ? 0 : 5 * smoothstep(0.4, 0.1, back) },
      letters: LETTERS - 0.36 * dark,
      dim: 0.42 * dark,
      haze: 1,
      wind,
      ear: { ...s.ear, flash: running ? 0.1 + burst : 0.1 + 1.1 * Math.exp(-back / 0.24) * (0.8 + 0.2 * Math.sin(clock * 90)) },
      picture: 1 + 1.4 * struck + burst,
      smear: running ? 0.5 * smoothstep(p.exitFrom, p.length, at) : 1.3 * Math.exp(-back / 0.22),
    },
  };
}
