/** Ex Machina: a skin of fine metal net goes on from her over the dark side. Something is under it, and it comes to the hand. */
import { pointer } from "../cave-drip/pointer";
import { clamp, lerp, smoothstep, type Point } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { wideness } from "../night-shutters/wide-land.glsl";
import { createBody, moveBody } from "./body";
import { BODIES, SKIN } from "./material";

/** The left edge of her face, a share of the still's width. */
export const HER = 0.462;
/** Seconds it goes on waiting where the hand was last. */
const WAITS = 1.6;
/** One breath of light. */
const BREATH = 5.2;

export function layoutOf(s: SurfaceScene) {
  const k = clamp(s.ink.width / 500, 0.68, 1.35);
  const right = s.ink.left + s.ink.width;
  const home: Point = s.phone ? { x: s.width * 0.22, y: s.ink.top - 68 } : { x: s.ink.left + 0.66 * s.ink.width, y: s.ink.top - 138 * k };
  const edge = right + 22 * k;
  // Wide pages: from there it thins out all the way into the left edge of her room.
  const thin = wideness(s.still) * Math.max(0, s.still.left + 0.085 * s.still.width - edge);
  return { k, home, edge, thin, top: s.phone ? s.ink.top - 44 : 0 };
}

function play({ scene: s, field, time, now }: Stage): Play {
  const { k, home, edge, thin, top } = layoutOf(s);
  const body = createBody(home, BODIES);
  let seen = pointer.moves;
  let moved = -99;
  let breathed = -99;
  let flow = 0.12;
  let phase = 0.62;
  let rise = 0;
  let glow = 0.9;
  let busy = false;
  const near = { much: 0, x: 0, y: 0 };
  const ring = { x: 0, y: 0, r: 0, much: 0 };
  const power = { light: 1, red: 0, thread: 1 };
  let call: { x: number; y: number; until: number } | null = null;
  let push = 0;

  const under = (x: number, y: number): Point => ({ x: clamp(x, 30 * k, s.phone ? s.width - 24 : edge + 40 * k), y: clamp(y, (s.phone ? top : 0) + 20, s.height - 70 * k) });
  const send = (x: number, y: number, long: number, far: number) => {
    time.over(long, (t) => Object.assign(ring, { x, y, r: far * (1 - (1 - t) ** 1.6), much: (1 - t) ** 1.2 }));
  };

  /** Power goes, all is red, it turns to you and comes very close; then the light is back and nothing has happened. */
  const outage = () => {
    busy = true;
    time.over(0.16, (t) => (power.light = 1 - 0.9 * t));
    time.over(0.3, (t) => (power.thread = 1 - 0.85 * t));
    time.over(0.5, (t) => {
      power.red = smoothstep(0, 1, t);
      power.light = 0.1 + 0.62 * t;
      power.thread = 0.15 + 0.85 * t;
    }, 0.55);
    time.over(1.7, (t) => (near.much = smoothstep(0, 1, t)), 0.95);
    // It holds still in front of you, only breathing.
    time.over(1.25, (t) => (near.much = 1 + 0.045 * Math.sin(t * Math.PI * 2)), 2.65);
    time.over(0.18, (t) => {
      power.light = 0.72 * (1 - t) + 0.12 * t;
      power.thread = 1 - 0.8 * t;
    }, 3.9);
    time.over(0.7, (t) => {
      power.red = 1 - smoothstep(0, 0.35, t);
      power.light = 0.12 + 0.88 * smoothstep(0, 1, t);
      power.thread = 0.2 + 0.8 * t;
    }, 4.12);
    time.over(0.34, (t) => (near.much = 1 - smoothstep(0, 1, t)), 4.02);
    time.after(4.9, () => (busy = false));
  };

  return {
    stroke: ({ from, to, speed }) => {
      field.stroke(from.x, from.y, to.x, to.y, (27 - 6 * Math.min(1, speed / 2200)) * Math.max(0.82, k), 17 * k);
      moved = now();
      call = { ...under(to.x, to.y), until: now() + WAITS };
    },
    click: (go, x, y) => {
      if (go === 1) {
        // A touch: it gives way, light runs out from there, and it comes to see.
        time.over(0.1, (t) => field.press(x, y, 30 * k, 20 * k * t));
        send(x, y, 1.5, 430 * k);
        call = { ...under(x, y), until: now() + 3 };
      } else if (go === 2) {
        // It is there before you are, and pushes back.
        const p = under(x, y);
        call = { ...p, until: now() + 3 };
        Object.assign(body[0], { x: lerp(body[0].x, p.x, 0.7), y: lerp(body[0].y, p.y, 0.7) });
        time.over(0.28, (t) => (push = smoothstep(0, 1, t)), 0.05);
        time.over(1.7, (t) => (push = 1 - smoothstep(0, 1, t)), 0.75);
        time.after(0.3, () => send(p.x, p.y, 1.2, 300 * k));
      } else if (busy) send(x, y, 1.2, 400 * k);
      else outage();
    },
    alone: () => (breathed = now()),
    step: (dt) => {
      if (pointer.moves !== seen) {
        seen = pointer.moves;
        if (pointer.here && pointer.x < edge + 190 * k) {
          call = { ...under(pointer.x, pointer.y), until: now() + WAITS };
          moved = now();
        }
      }
      if (call && now() > call.until) call = null;
      const b = now() - breathed;
      const alone = b < BREATH ? Math.sin((Math.PI * b) / BREATH) ** 2 : 0;
      const middle = { x: s.phone ? s.width / 2 : s.ink.left + 0.6 * s.ink.width, y: s.phone ? s.ink.top + 6 : s.ink.top - 78 * k };
      const want = near.much > 0.01 || busy ? { ...middle, pull: 3.4 } : call ? { x: call.x, y: call.y, pull: 6 } : { x: home.x - 84 * k * Math.sin((Math.PI * 2 * Math.min(b, BREATH)) / BREATH) * (b < BREATH ? 1 : 0), y: home.y + 12 * k * alone, pull: 2.6 };
      const moving = moveBody(body, want, dt, k);
      const to = call ? 1 : 0.55 * alone;
      rise += (to - rise) * (1 - Math.exp(-dt * 4));
      const shine = 0.9 + 0.5 * alone + (call ? 0.35 : 0);
      glow += (shine - glow) * (1 - Math.exp(-dt * 3));
      const speed = b < BREATH || call || busy ? 1 : 0;
      flow += (speed - flow) * (1 - Math.exp(-dt * 2.2));
      if (speed === 0 && flow < 0.02) flow = 0;
      phase += flow * dt * 0.42;
      return moving || flow > 0 || call !== null || now() - moved < 0.4;
    },
    values: () => {
      const r = [112, 80, 62, 48].map((v) => v * k);
      const h = [84, 44, 28, 16].map((v) => v * k);
      const list = body.flatMap((p, i) => {
        const size = r[i] * (i === 0 ? 1 - 0.2 * push : 1);
        const high = h[i] * (1 + 0.42 * rise + (i === 0 ? 0.95 * push : 0));
        return [p.x, p.y, lerp(size, i === 0 ? (s.phone ? 122 : 205 * k) : size * 1.4, near.much), lerp(high, i === 0 ? (s.phone ? 150 : 275 * k) : high * 0.6, near.much)];
      });
      const eye = { x: lerp(s.phone ? s.width / 2 : 300 * k, body[0].x, near.much), y: lerp(s.height * 0.45, body[0].y, near.much) };
      return {
        uForm: [0, s.phone ? s.ink.top - 66 : s.ink.top - 176 * k, 74 * k, k],
        uEye: [eye.x, eye.y, 520 * k], uCell: (s.phone ? 8.4 : 10.6) * (s.phone ? 1 : k),
        uEdge: [edge, top, thin], uBody: list, uGlow: [glow * (1 + 0.5 * near.much), phase],
        uRing: [ring.x, ring.y, ring.r, ring.much], uPower: [power.light, power.red, power.thread],
      };
    },
  };
}

export const MESH_SKIN: SurfaceSpec = {
  id: "mesh-skin",
  picture: "k0Ta9Cs7PJaTyfomMgqvSTcUOnG",
  letters: "mine",
  heal: 5,
  rim: 0.3,
  alone: [0.4, 24, 34],
  follow: true,
  people: [
    [0.462, -0.05], [0.468, 0.15], [0.482, 0.21], [0.505, 0.3], [0.53, 0.38], [0.552, 0.45], [0.585, 0.53], [0.625, 0.545], [0.662, 0.52], [0.668, 0.58], [0.606, 0.65],
    [0.577, 0.74], [0.562, 0.85], [0.532, 0.94], [0.512, 1.05], [1.05, 1.05], [0.985, 0.74], [0.925, 0.58], [0.885, 0.46], [0.835, 0.28], [0.835, -0.05],
  ],
  area: (s) => {
    const { edge, k, thin, top } = layoutOf(s);
    if (s.phone) return { left: 0, top: top - 80, width: s.width, height: s.height };
    return { left: 0, top: 0, width: Math.max(edge + thin + 260 * k, s.width * 0.66), height: s.height };
  },
  material: SKIN,
  uniforms: {
    uForm: "vec4", uEye: "vec3", uCell: "float", uEdge: "vec3", uBody: `vec4[${BODIES}]`, uGlow: "vec2", uRing: "vec4", uPower: "vec3",
  },
  play,
};

