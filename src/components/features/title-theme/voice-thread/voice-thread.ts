/** Her: the last letter of her name runs out into one warm thread, and the thread goes to his ear. It speaks, listens, laughs and answers. */
import { pointer } from "../cave-drip/pointer";
import { clamp, lerp, smoothstep, type Point } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { POINTS, WOOL } from "./material";
import { answerTo, createThread, moveThread, pluck, type Pull } from "./thread";

/** Shares of the still: his left outline (for tablets), and his ear. */
export const HIM = 0.572;
const EAR = [0.5905, 0.428] as const;
/** The end of the r (a little inside, so that nothing shows between), as shares of the logo. */
const R_END = { x: 0.985, y: 0.3615, half: 0.1045 };
/** Half the thickness of the wool on a phone, css px. */
const PHONE_WOOL = 6;

export interface Way {
  from: Point;
  mid: Point;
  to: Point;
  /** Its length, css px. */
  long: number;
  arm: number;
}

/** Beside the picture it comes out of the r; under it (phones) it comes in over her name from the edge. */
export function wayOf(s: SurfaceScene): Way {
  const to = { x: s.still.left + EAR[0] * s.still.width, y: s.still.top + EAR[1] * s.still.height };
  const { ink } = s;
  const from = s.phone ? { x: -14, y: lerp(to.y, ink.top, 0.52) } : { x: ink.left + R_END.x * ink.width, y: ink.top + R_END.y * ink.height };
  const mid = s.phone ? { x: to.x * 0.48, y: from.y + 10 } : { x: lerp(from.x, to.x, 0.5), y: lerp(from.y, to.y, 0.5) + 0.05 * Math.abs(to.x - from.x) };
  let long = 0;
  let last = from;
  for (let i = 1; i <= 24; i++) {
    const p = onWay({ from, mid, to }, i / 24);
    long += Math.hypot(p.x - last.x, p.y - last.y);
    last = p;
  }
  return { from, mid, to, long, arm: s.phone ? PHONE_WOOL : R_END.half * ink.height };
}

export function onWay({ from, mid, to }: Pick<Way, "from" | "mid" | "to">, t: number): Point {
  const u = 1 - t;
  return { x: u * u * from.x + 2 * u * t * mid.x + t * t * to.x, y: u * u * from.y + 2 * u * t * mid.y + t * t * to.y };
}

/** Where on the way a point is, and how far beside it (the thread's own side). */
export function beside(way: Way, p: Point): { t: number; far: number } {
  let [t, least] = [0, Infinity];
  for (let i = 0; i <= 60; i++) {
    const q = onWay(way, i / 60);
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < least) [t, least] = [i / 60, d];
  }
  const [a, b, q] = [onWay(way, Math.max(0, t - 0.01)), onWay(way, Math.min(1, t + 0.01)), onWay(way, t)];
  const n = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { t, far: (-(b.y - a.y) * (p.x - q.x) + (b.x - a.x) * (p.y - q.y)) / n };
}

interface Burst {
  at: number;
  long: number;
  /** Whole waves that go through while it lasts, so that it ends as it began. */
  waves: number;
  laugh: boolean;
}

/** How loud `t` (0..1) into a sentence, or a laugh: 1 is how it rests. */
export function loudness(t: number, laugh: boolean): number {
  if (t <= 0 || t >= 1) return 1;
  const inside = smoothstep(0, 0.08, t) * (1 - smoothstep(0.86, 1, t));
  const said = laugh ? 0.25 + 1.45 * Math.abs(Math.sin(t * Math.PI * 6)) * (1 - 0.55 * t) : 0.35 + 0.75 * Math.abs(Math.sin(t * 9.4)) + 0.4 * Math.abs(Math.sin(t * 17.3 + 0.8));
  return lerp(1, said, inside);
}

function play({ scene: s, field, time, now }: Stage): Play {
  const way = wayOf(s);
  const k = s.phone ? 0.66 : clamp(way.long / 530, 0.6, 1.3);
  const wave = s.phone ? 76 : Math.min(148 * k, way.long / 2.2);
  const high = Math.min(46 * k, wave * 0.31);
  const thread = createThread(POINTS);
  const bursts: Burst[] = [];
  const line = new Array<number>(POINTS * 4).fill(0);
  const ring = { x: 0, y: 0, r: 0, much: 0 };
  const choir = { open: 0, gone: 0, dusk: 0, light: 1, hush: 1 };
  let [seen, busy, flow, listens] = [pointer.moves, false, 0, 0];
  let lean: (Pull & { until: number }) | null = null;
  let held: (Pull & { at: number }) | null = null;
  let track: number[] = [];
  let spoke = -99;
  let rubbed = 0;
  let answer: { at: number; list: number[] } | null = null;

  const say = (long: number, waves: number, laugh = false) => {
    if (bursts.length < 3) bursts.push({ at: now(), long, waves, laugh });
  };
  const call = (x: number, y: number) => {
    const b = beside(way, { x, y });
    const q = onWay(way, b.t);
    const gap = Math.hypot(q.x - x, q.y - y);
    const far = Math.max(320 * k, gap + 120 * k);
    time.over(1.25, (t) => Object.assign(ring, { x, y, r: far * (1 - (1 - t) ** 1.7), much: (1 - t) ** 1.3 }));
    // It swings when the ring gets there.
    time.after(1.25 * (1 - Math.max(0, 1 - gap / far) ** (1 / 1.7)), () => pluck(thread, clamp(b.t, 0.15, 0.85), (b.far > 0 ? -1 : 1) * 1150 * k, 0.1));
  };

  /** One becomes thousands; they go out one by one; one is left. */
  const all = () => {
    busy = true;
    time.over(0.6, (t) => (choir.hush = 1 - 0.9 * smoothstep(0, 1, t)));
    time.over(1.3, (t) => (choir.dusk = smoothstep(0, 1, t)), 0.25);
    time.over(2.1, (t) => (choir.open = smoothstep(0, 1, t)), 0.45);
    time.over(2.6, (t) => (choir.gone = t ** 0.8), 3.7);
    time.over(1.4, (t) => (choir.light = 1 - 0.38 * smoothstep(0, 1, t)), 4.6);
    time.after(6.4, () => (choir.open = choir.gone = 0));
    // For a moment there is only this one. Then it is day again.
    time.over(1.9, (t) => {
      choir.dusk = 1 - smoothstep(0, 1, t);
      choir.light = 0.62 + 0.38 * smoothstep(0, 1, t);
      choir.hush = 0.1 + 0.9 * smoothstep(0.2, 1, t);
    }, 7.3);
    time.after(9.3, () => (busy = false));
  };

  const swing = (t: number) => {
    const x = t * POINTS;
    const i = clamp(Math.round(x), 0, POINTS - 1);
    return line[i * 4];
  };

  return {
    stroke: ({ from, to, speed }) => {
      field.stroke(from.x, from.y, to.x, to.y, (s.phone ? 7 : 9.5) * Math.max(0.8, k), 14);
      const b = beside(way, to);
      const near = Math.abs(b.far - swing(b.t)) < 58 * k && b.t > 0.03 && b.t < 0.97;
      if (near || held) {
        const was = beside(way, from);
        const slid = Math.abs(b.t - was.t) * way.long;
        const across = Math.abs(b.far - was.far);
        rubbed = slid > across * 2.2 && Math.abs(b.far) < 80 * k ? rubbed + slid : rubbed * 0.8;
        if (rubbed > 190 * k && speed > 120) {
          rubbed = 0;
          say(1.5, 6, true);
        }
        held = { t: clamp(b.t, 0.05, 0.95), far: clamp(b.far, -190 * k, 190 * k), firm: 1, at: now() };
      }
      track.push(to.y);
      if (track.length > 120) track.shift();
      spoke = now();
      answer = null;
    },
    click: (go, x, y) => {
      call(x, y);
      if (go === 1) say(2.2, 5);
      else if (go === 2) say(1.7, 7, true);
      else if (!busy) all();
    },
    alone: () => say(3.9, 9),
    step: (dt) => {
      const t = now();
      if (pointer.moves !== seen) {
        seen = pointer.moves;
        const b = beside(way, pointer);
        const gap = b.far - swing(b.t);
        if (pointer.here && Math.abs(gap) < 170 * k && b.t > 0.02 && b.t < 0.98) lean = { t: clamp(b.t, 0.12, 0.88), far: clamp(b.far, -110 * k, 110 * k) * 0.62, firm: 0, until: t + 1.5 };
      }
      if (lean && t > lean.until) lean = null;
      if (held && t - held.at > 0.2) held = null;
      if (track.length > 0 && t - spoke > 0.45) {
        const list = answerTo(track, (s.phone ? 17 : 52) * k);
        if (list.length > 0) {
          answer = { at: t, list };
          time.after(0.5, () => say(1.4, 3));
        }
        track = [];
      }
      let mouth: number | null = null;
      if (answer) {
        const i = Math.floor((t - answer.at) * 60);
        if (i >= answer.list.length) answer = null;
        else mouth = answer.list[i];
      }
      const moves = moveThread(thread, dt, held ?? lean, mouth);
      const to = held || lean ? 1 : 0;
      listens += (to - listens) * (1 - Math.exp(-dt * 5));
      if (to === 0 && listens < 0.01) listens = 0;
      for (let i = bursts.length - 1; i >= 0; i--) if (t - bursts[i].at > bursts[i].long) bursts.splice(i, 1);
      if (choir.open > 0) flow += dt * 0.55;
      return moves || bursts.length > 0 || listens > 0 || answer !== null || track.length > 0;
    },
    values: () => {
      let [phase, loud] = [0.9, 1];
      for (const b of bursts) {
        const t = clamp((now() - b.at) / b.long, 0, 1);
        phase += Math.PI * 2 * b.waves * smoothstep(0, 1, t);
        loud *= loudness(t, b.laugh);
      }
      const much = Math.min(1.7, loud) * (1 - 0.72 * listens) * choir.hush;
      let wool = 0;
      for (let i = 0; i < POINTS; i++) {
        const t = i / (POINTS - 1);
        const env = Math.exp(-(((t - 0.52) / 0.225) ** 2)) * smoothstep(0, 0.14, t) * (1 - smoothstep(0.86, 1, t));
        const x = (t * way.long * Math.PI * 2) / wave;
        const said = high * much * env * (0.92 * Math.sin(x - phase) + 0.13 * Math.sin(1.87 * x - 2 * phase + 0.7));
        const off = said + thread.off[i];
        if (i > 0) wool += Math.hypot(way.long / (POINTS - 1), off - line[i * 4 - 4]);
        line[i * 4] = off;
        line[i * 4 + 1] = env * Math.min(1.25, much);
        line[i * 4 + 2] = wool;
      }
      return {
        uFrom: [way.from.x, way.from.y, way.to.x, way.to.y], uMid: [way.mid.x, way.mid.y],
        uYarn: [way.long, way.arm, s.phone ? PHONE_WOOL : 10 * k, k], uLine: line,
        uRing: [ring.x, ring.y, ring.r, ring.much], uChoir: [choir.open, choir.gone, choir.dusk, choir.light], uFlow: flow,
        uEdge: [s.still.left + 0.35 * s.still.width, 0.21 * s.still.width],
      };
    },
  };
}

export const VOICE_THREAD: SurfaceSpec = {
  id: "voice-thread",
  picture: "sPPsR9f4K0movWVQ99u4uMqFzEL",
  letters: "mine",
  heal: 3.4,
  rim: 0,
  alone: [0.4, 21, 32],
  follow: true,
  people: [
    [0.66, 0.025], [0.61, 0.1], [0.58, 0.19], [0.577, 0.3], [0.588, 0.355], [0.589, 0.42], [0.597, 0.49], [0.612, 0.53], [0.616, 0.59], [0.604, 0.63], [0.53, 0.685], [0.46, 0.735],
    [0.425, 0.83], [0.405, 0.93], [0.39, 1.05], [0.98, 1.05], [0.976, 0.86], [0.92, 0.77], [0.81, 0.68], [0.79, 0.65], [0.8, 0.57], [0.825, 0.46], [0.845, 0.33], [0.862, 0.22], [0.84, 0.12], [0.79, 0.04], [0.74, 0.015],
  ],
  material: WOOL,
  uniforms: {
    uFrom: "vec4", uMid: "vec2", uYarn: "vec4", uLine: `vec4[${POINTS}]`, uRing: "vec4", uChoir: "vec4", uFlow: "float", uEdge: "vec2",
  },
  play,
};
