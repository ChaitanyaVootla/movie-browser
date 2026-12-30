/** Slate scales that breathe. What the hand, the clicks and the breath do; how it looks is in slate.glsl.ts. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { SLATE_MATERIAL } from "./slate.glsl";

/** Between the eyes of the head in the still, shares of it: the rings lie around this point. */
const HEAD = { u: 0.74, v: 0.11 };

export function scalesOf(s: SurfaceScene) {
  const size = s.phone ? 0.62 : clamp(s.height / 540, 0.85, 1.4);
  const head = { x: s.still.left + HEAD.u * s.still.width, y: s.still.top + HEAD.v * s.still.height };
  // On a phone they lie under the picture, else left of her.
  const flat = s.phone;
  const reach = flat ? Math.max(200, s.ink.top + s.ink.height / 2 - head.y) : Math.hypot(head.x - s.ink.left - s.ink.width / 2, s.ink.top + s.ink.height / 2 - head.y);
  const wide = flat ? 45 : 104 * size;
  const edge = flat ? s.ink.top - 24 : Math.min(Math.max(s.ink.left + s.ink.width + 150 * size, s.width * 0.42), Math.min(...s.people.map((p) => p.x)) - 60);
  return { size, head, flat, edge, wide, many: Math.max(12, Math.round((2 * Math.PI * reach) / wide)) };
}

function play({ scene: s, field, bits, time, rng }: Stage): Play {
  const { size, head, flat, edge, wide, many } = scalesOf(s);
  const far = Math.hypot(Math.max(head.x, s.width - head.x), s.height - head.y) + 200;
  const breath = { at: -900, wide: 190, much: 0 };
  const deep = { at: -300, much: 0 };
  const rings = [0, 1, 2].map(() => ({ x: 0, y: 0, r: 0, much: 0 }));
  const falls = [0, 1, 2].map(() => ({ x: 0, y: 0, a: 0, size: 0, vx: 0, vy: 0, va: 0 }));
  const lost = { x: 0, y: 0, r: 0, much: 0 };
  let [ring, heat, lift, turnOf] = [0, 0, 0, 0];
  bits.floor = () => Infinity;
  const onScales = (x: number, y: number) => (flat ? y > edge : x < edge);
  const smooth = (k: number) => k * k * (3 - 2 * k);

  const sparks = (x: number, y: number, n: number, speed: number, spread = 1.1) => {
    bits.throw({ kind: "spark", n, x, y, wide: 14 * size, size: [1.6, 4.2 * size], speed, angle: -Math.PI / 2, spread, color: [1, 0.55, 0.16], life: 1.1 });
  };
  const smoke = (x: number, y: number, n: number) => {
    bits.throw({ kind: "puff", n, x, y, wide: 46 * size, size: [14 * size, 74 * size], speed: 70, angle: -Math.PI / 2, spread: 1, color: [0.2, 0.17, 0.14], life: 2.4 });
  };
  const knock = (x: number, y: number, much: number, long: number) => {
    const w = rings[ring++ % 3];
    const reach = flat ? 420 : 560 * size;
    Object.assign(w, { x, y });
    time.over(long, (k) => Object.assign(w, { r: reach * k, much: much * (1 - k) ** 0.8 }));
  };
  const breathe = (much: number) => {
    const me = ++turnOf;
    time.over(2.7, (k) => {
      if (me === turnOf) Object.assign(breath, { at: 120 + far * k, much: k < 1 ? much * Math.min(1, k * 8) : 0 });
    });
    time.over(1.6, (k) => (lift = much * Math.sin(Math.PI * k)), flat ? 0.2 : 0.9);
  };

  return {
    stroke: ({ from, to, speed }) => {
      if (!onScales(to.x, to.y)) return;
      field.stroke(from.x, from.y, to.x, to.y, Math.max(wide * 0.62, 40 * size) * (1 + 0.3 * Math.min(1, speed / 2000)), 10.5);
      if (rng() < 0.3) sparks(to.x, to.y, 2, 150);
    },
    click: (go, x, y) => {
      const [cx, cy] = onScales(x, y) ? [x, y] : flat ? [x, edge + 60] : [edge - 60, y];
      if (go === 1) {
        // A knock: a ring runs through all of them.
        knock(cx, cy, 1.15, 1.5);
        sparks(cx, cy, 16, 330);
      } else if (go === 2) {
        // A few break out; what is under them glows until new ones have grown.
        Object.assign(lost, { x: cx, y: cy, r: wide * 1.05 });
        time.over(0.12, (k) => (lost.much = k));
        time.over(2.6, (k) => (lost.much = 1 - smooth(k)), 3.6);
        falls.forEach((f, i) => Object.assign(f, { x: cx + (i - 1) * wide * 0.5, y: cy + (i % 2) * 18, a: between(rng, -0.5, 0.5), size: wide * between(rng, 0.7, 0.95), vx: (i - 1) * 90 + between(rng, -30, 30), vy: between(rng, -330, -190), va: between(rng, -4, 4) }));
        bits.throw({ kind: "crumb", n: 22, x: cx, y: cy, wide: wide * 0.6, size: [1.6 * size, 7 * size], speed: 230, angle: -Math.PI / 2, spread: 1.6, color: [0.25, 0.23, 0.2] });
        sparks(cx, cy, 26, 380);
        knock(cx, cy, 0.7, 0.9);
      } else {
        // One deep breath: all of them open from the head outwards, hold, and fall shut again.
        time.over(1.15, (k) => Object.assign(deep, { at: 60 + far * smooth(k), much: 1 }));
        time.over(1.3, (k) => (heat = lift = smooth(k)));
        time.over(0.7, (k) => Object.assign(deep, { at: -200, much: (1 - k) ** 2 }), 1.75);
        time.over(0.4, (k) => (lift = 1 - smooth(k)), 1.75);
        time.over(3.4, (k) => (heat = (1 - k) ** 1.6), 1.75);
        const spot = (): [number, number] => (flat ? [s.width * rng(), between(rng, edge + 20, s.height)] : [edge * rng(), s.height * between(rng, 0.15, 1)]);
        for (let i = 0; i < 12; i++) time.after(0.4 + i * 0.12, () => sparks(...spot(), 9, 420, 0.7));
        for (let i = 0; i < 5; i++) time.after(1.8 + i * 0.05, () => smoke(...spot(), 7));
      }
    },
    alone: (turn) => {
      breathe(turn === 1 ? 0.95 : 0.7);
      for (let i = 1; i < 6; i++) time.after(0.35 + i * 0.3, () => {
        const a = between(rng, flat ? 0.9 : 0.15, flat ? 2.2 : 0.8);
        const r = 120 + far * ((0.35 + i * 0.3) / 2.7);
        const [x, y] = [head.x - Math.cos(a) * r, head.y + Math.sin(a) * r];
        if (onScales(x, y)) sparks(x, y, 5, 260, 0.8);
      });
    },
    step: (dt) => {
      let moving = false;
      for (const f of falls) {
        if (!f.size) continue;
        f.vy += 1500 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.a += f.va * dt;
        if (f.y > s.height + 90) f.size = 0;
        moving = true;
      }
      return moving;
    },
    values: () => ({
      uHead: [head.x, head.y, 100, many], uFlat: flat ? 1 : 0, uEdge: [edge, 0.9 * wide, (flat ? 0.75 : 0.62) * wide, flat ? 50 : 190 * size],
      uBreath: [breath.at, breath.wide, breath.much], uDeep: [deep.at, deep.much], uHeat: heat, uLift: lift, uRest: 1,
      uRing: rings.flatMap((w) => [w.x, w.y, w.r, w.much]), uLost: [lost.x, lost.y, Math.max(1, lost.r), lost.much], uFall: falls.flatMap((f) => [f.x, f.y, f.a, f.size]),
    }),
  };
}

export const SLATE: SurfaceSpec = {
  id: "slate-scales",
  picture: "vXpeJJs1z8OKC88CNJX9O9QOhtr",
  people: [[0.585, 0.95], [0.61, 0.42], [0.63, 0.36], [0.64, 0.24], [0.665, 0.24], [0.675, 0.36], [0.695, 0.42], [0.74, 0.95]],
  material: SLATE_MATERIAL,
  uniforms: { uHead: "vec4", uFlat: "float", uEdge: "vec4", uBreath: "vec3", uDeep: "vec2", uHeat: "float", uLift: "float", uRest: "float", uRing: "vec4[3]", uLost: "vec4", uFall: "vec4[3]" },
  letters: "mine",
  heal: 3.4,
  rim: 0,
  alone: [0.8, 7, 15],
  area: (s) => {
    const { flat, edge, wide } = scalesOf(s);
    return flat ? { left: 0, top: edge - wide, width: s.width, height: s.height - edge + wide } : { left: 0, top: 0, width: Math.max(edge + wide, s.ink.left + s.ink.width + 24), height: s.height };
  },
  play,
};
