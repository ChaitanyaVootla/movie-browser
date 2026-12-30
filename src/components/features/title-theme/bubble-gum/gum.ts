/** Sex Education: the title in glossy pink bubble gum before the picture's own teal; it pulls strands, and it blows bubbles. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { MATERIAL, MOST_BUBBLES, MOST_STRANDS } from "./material";
import { Strand, type Dot } from "./strand";

/** Where the first singer begins, share of the still. */
const SINGER = 0.235;
/** Linear light. */
const PINK: [number, number, number] = [1, 0.42, 0.58];
/** How much of the wall shows through the bubble at rest. */
const REST_THIN = 0.42;
const smooth = (t: number) => t * t * (3 - 2 * t);
const spring = (t: number) => 1 - Math.exp(-5 * t) * Math.cos(11 * t);

interface Bubble {
  x: number;
  y: number;
  big: number;
  age: number;
  /** Seconds it takes to grow, and when it pops. */
  grows: number;
  pops: number;
}

function play({ scene: s, time, rng, bits, field, now, toLetters }: Stage): Play {
  const { ink, still, phone } = s;
  const k = ink.width / 419;
  const right = ink.left + ink.width;
  const singers = still.left + SINGER * still.width;
  const crowded = !phone && singers < right + 30;
  const hold: Dot[] = [];
  for (let y = ink.top; y < ink.top + ink.height; y += 7 * k) for (let x = ink.left; x < right; x += 7 * k) if (toLetters(x, y) < -1.2 * k) hold.push({ x, y });
  const nearest = (x: number, y: number): Dot => {
    let best: Dot = { x: ink.left + ink.width / 2, y: ink.top + ink.height * 0.7 };
    let far = Infinity;
    for (const h of hold) {
      const d = (h.x - x) ** 2 + (h.y - y) ** 2;
      if (d < far) [far, best] = [d, h];
    }
    return best;
  };
  // Strands that always hang there: somebody has pulled at it before.
  const stays: { a: Dot; b: Dot; sag: number; thin: number }[] = phone
    ? [
        { a: nearest(ink.left, ink.top + ink.height * 0.9), b: { x: -8, y: ink.top + ink.height * 0.55 }, sag: 20, thin: 1.3 },
        { a: nearest(right, ink.top + ink.height * 0.8), b: { x: s.width + 8, y: ink.top + ink.height * 0.42 }, sag: 24, thin: 1.3 },
      ]
    : [
        { a: nearest(ink.left + ink.width * 0.31, ink.top), b: { x: ink.left + ink.width * 0.2, y: -12 }, sag: 9, thin: 2.1 },
        { a: nearest(ink.left, ink.top + ink.height * 0.7), b: { x: -12, y: ink.top + ink.height * 0.28 }, sag: 16, thin: 1.7 },
        ...(crowded ? [] : [{ a: nearest(right, ink.top + ink.height * 0.62), b: { x: right + 128, y: -12 }, sag: 44, thin: 1.8 }]),
      ];
  // The mouth of the bubble, on the letters under it.
  const mouth = nearest(ink.left + ink.width * 0.86, ink.top + ink.height * 0.5);
  const always = stays.length + 1;
  const live: Strand[] = [];
  let held: Strand | null = null;
  let heldAt = -9;
  let went = 0;

  // The bubble in the free corner beside the first line.
  const rest = { x: ink.left + ink.width * 0.872, y: ink.top + ink.height * 0.285, r: ink.width * 0.116 };
  const main = { x: rest.x, y: rest.y, r: rest.r, wob: 0, thin: REST_THIN, pop: 0 };
  const more: Bubble[] = [];
  // As big as the free half allows.
  const reach = phone ? s.width * 0.33 : crowded ? ink.width * 0.5 : clamp((singers - 26) / 2, 200, s.height * 0.56);
  const giant = { x: phone ? s.width / 2 : crowded ? ink.left + ink.width * 0.5 : singers - 16 - reach, y: ink.top + ink.height * (phone ? 0.78 : 0.42), r: reach };
  const chew = { x: 0, much: 0 };
  const splat = { r: 0, holes: 0, drop: 0 };
  let act = -1;
  let puff = -1;

  const chewAt = (x: number, much = 1) => {
    time.over(0.75, (t) => Object.assign(chew, { x, much: much * Math.sin(Math.PI * t) * (1 - t * 0.3) }));
  };
  const spray = (x: number, y: number, r: number, n: number) => {
    bits.throw({ kind: "drop", n, x, y, wide: r * 1.5, size: [1.6 * k + 0.6, 5 * k + 1], speed: 90 + r * 1.3, angle: -Math.PI / 2, spread: Math.PI, color: PINK, life: 0.9 });
  };
  const blow = (x: number, y: number, big: number, delay = 0) => {
    if (more.length >= MOST_BUBBLES - 1) more.shift();
    more.push({ x, y, big, age: -delay, grows: 0.75, pops: 1.25 + rng() * 0.25 });
  };

  return {
    stroke: ({ from, to }) => {
      if (act >= 0) return;
      const t = now();
      const start = () => {
        const at = nearest(from.x, from.y);
        if (live.length >= MOST_STRANDS - always) live.shift();
        held = new Strand(at, from, k, 0.9 + rng() * 0.6);
        live.push(held);
        went = 0;
      };
      if (!held || t - heldAt > 0.2) start();
      heldAt = t;
      went += Math.hypot(to.x - from.x, to.y - from.y);
      held?.hold(to.x, Math.min(to.y, s.height - 30));
      // The hand sticks to the wall now and then and takes a new one.
      if (went > 150 * Math.max(0.6, k)) start();
      field.stroke(from.x, from.y, to.x, to.y, 13 * Math.max(0.6, k), -3.4);
    },
    click: (go, x, y) => {
      field.press(x, y, 20, 5);
      if (go === 3 && act < 0) {
        act = 0;
        held = null;
        return;
      }
      const at = nearest(x, y);
      chewAt(at.x);
      blow(x, clamp(y, 24, s.height - 40), (go === 1 ? 46 : 38) * Math.max(0.62, k));
      if (go === 2) {
        const second = nearest(ink.left + ink.width * (x > ink.left + ink.width / 2 ? 0.2 : 0.8), ink.top + ink.height * 0.6);
        blow(second.x, second.y - 8 * k, 30 * Math.max(0.7, k), 0.22);
        time.after(0.2, () => chewAt(second.x));
      }
    },
    alone: () => {
      if (act < 0 && puff < 0) puff = 0;
    },
    step: (dt) => {
      const t = now();
      let moving = false;
      if (held && t - heldAt > 0.14) held = null;
      for (let i = live.length - 1; i >= 0; i--) {
        const q = live[i];
        if (q.step(dt, q === held)) moving = true;
        else {
          live.splice(i, 1);
          chewAt(q.from.x, 0.8);
        }
      }
      for (let i = more.length - 1; i >= 0; i--) {
        const b = more[i];
        const was = b.age;
        b.age += dt;
        if (was < b.pops && b.age >= b.pops) spray(b.x, b.y, b.big, 9);
        if (b.age > b.pops + 0.3) more.splice(i, 1);
        moving = true;
      }
      if (puff >= 0) {
        // A breath: it grows, holds, and sinks back.
        puff += dt;
        const g = puff < 1.5 ? smooth(clamp(puff / 1.5, 0, 1)) : 1 - spring(puff - 1.5);
        main.r = rest.r * (1 + 0.62 * g);
        main.y = rest.y - rest.r * 0.5 * g;
        main.x = rest.x + rest.r * 0.16 * g;
        main.wob = 0.5 * Math.exp(-Math.abs(puff - 1.7) * 1.4);
        main.thin = REST_THIN + 0.25 * g;
        if (puff > 3.4) {
          puff = -1;
          Object.assign(main, { ...rest, wob: 0, thin: REST_THIN });
        }
        moving = true;
      }
      if (act >= 0) {
        const was = act;
        act += dt;
        puff = -1;
        moving = true;
        if (act < 1.95) {
          // Three breaths, each bigger.
          const b = act / 1.95;
          const g = clamp((smooth(b) * 3 + 0.32 * Math.sin(b * 6 * Math.PI)) / 3, 0, 1);
          main.r = rest.r + (giant.r - rest.r) * g;
          main.x = rest.x + (giant.x - rest.x) * g;
          main.y = rest.y + (giant.y - rest.y) * g;
          main.thin = REST_THIN + (1 - REST_THIN) * g;
          main.wob = 0.4 + 0.6 * b;
        } else if (was < 1.95) {
          spray(giant.x, giant.y, giant.r, 34);
          chewAt(ink.left + ink.width / 2, 1.2);
        }
        if (act >= 1.95) {
          main.pop = clamp((act - 1.95) / 0.2, 0, 1);
          const out = clamp((act - 1.95) / 0.16, 0, 1);
          const back = clamp((act - 3.15) / 0.85, 0, 1);
          splat.r = giant.r * 0.92 * Math.sqrt(out) * (1 - 0.45 * back * back);
          splat.drop = 20 * k * smooth(clamp((act - 2.05) / 1.6, 0, 1));
          splat.holes = 0.2 + 0.05 * clamp((act - 2.1) / 1.1, 0, 1) + 0.8 * smooth(back);
        }
        if (was < 3.6 && act >= 3.6) chewAt(ink.left + ink.width / 2, 1);
        if (act >= 4) {
          splat.r = 0;
          const g = spring((act - 4) * 0.9);
          Object.assign(main, { x: rest.x, y: rest.y + rest.r * 0.7 * (1 - Math.min(g, 1)), r: Math.max(0.01, rest.r * g), thin: REST_THIN, pop: 0, wob: 0.6 * Math.exp(-(act - 4) * 3) });
        }
        if (act > 5.3) {
          act = -1;
          Object.assign(main, { ...rest, wob: 0, thin: REST_THIN, pop: 0 });
        }
      }
      return moving || chew.much > 0.001;
    },
    values: () => {
      const line = new Array<number>(MOST_STRANDS * 4).fill(0);
      const of = new Array<number>(MOST_STRANDS * 4).fill(0);
      stays.forEach((q, i) => {
        line.splice(i * 4, 4, q.a.x, q.a.y, q.b.x, q.b.y);
        of.splice(i * 4, 4, q.sag, q.thin, 7 * k, q.thin);
      });
      if (main.pop <= 0) {
        const up = Math.min(main.r * 0.9, rest.r * 1.1);
        line.splice(stays.length * 4, 4, mouth.x, mouth.y, main.x + (mouth.x - main.x) * 0.5, Math.min(mouth.y - 2, main.y + up));
        of.splice(stays.length * 4, 4, 0.5, 9 * k, 15 * k, 15 * k);
      }
      live.forEach((q, n) => {
        const i = n + always;
        line.splice(i * 4, 4, q.from.x, q.from.y, q.end.x, q.end.y);
        of.splice(i * 4, 4, q.sag, q.thin, 9.5 * k, 5 * k + 1.2);
      });
      const round = new Array<number>(MOST_BUBBLES * 4).fill(0);
      const look = new Array<number>(MOST_BUBBLES * 3).fill(0);
      round.splice(0, 4, main.x, main.y, main.r, main.pop);
      look.splice(0, 3, main.thin, main.wob, 0);
      more.forEach((b, n) => {
        const grown = b.age < 0 ? 0 : spring(clamp(b.age / b.grows, 0, 2) * 0.8) * (1 + 0.12 * b.age);
        round.splice((n + 1) * 4, 4, b.x, b.y - b.big * 0.35 * Math.min(1, grown), b.big * Math.max(0, grown), clamp((b.age - b.pops) / 0.2, 0, 1));
        look.splice((n + 1) * 3, 3, 0.25, 0.35, n + 1);
      });
      return {
        uLine: line, uLineOf: of, uRound: round, uLook: look, uK: k, uLive: always, uChew: [chew.x, chew.much],
        uSplat: [giant.x, giant.y, splat.r, splat.holes], uDrop: splat.drop, uEdge: [singers, phone ? ink.top - 30 : -999, crowded ? 1 : 0],
      };
    },
  };
}

export const BUBBLE_GUM: SurfaceSpec = {
  id: "bubble-gum", picture: "cW5QKkZ8FPzutHTuP2XEiETyYZF",
  people: [[0.27, 1.01], [0.265, 0.76], [0.235, 0.66], [0.24, 0.52], [0.26, 0.4], [0.295, 0.345], [0.298, 0.22], [0.32, 0.18], [0.36, 0.2], [0.385, 0.27], [0.392, 0.19], [0.42, 0.155], [0.455, 0.2], [0.47, 0.27], [0.5, 0.19], [0.545, 0.19], [0.57, 0.17], [0.6, 0.14], [0.65, 0.17], [0.68, 0.19], [0.72, 0.19], [0.76, 0.18], [0.81, 0.19], [0.85, 0.14], [0.9, 0.2], [0.94, 0.2], [1.01, 0.24], [1.01, 1.01]],
  material: MATERIAL,
  uniforms: {
    uLine: `vec4[${MOST_STRANDS}]`, uLineOf: `vec4[${MOST_STRANDS}]`, uRound: `vec4[${MOST_BUBBLES}]`, uLook: `vec3[${MOST_BUBBLES}]`,
    uK: "float", uLive: "float", uChew: "vec2", uSplat: "vec4", uDrop: "float", uEdge: "vec3",
  },
  letters: "mine", heal: 2.2, rim: 0.3, alone: [0.4, 16, 28],
  area: (s) => (s.phone ? { left: 0, top: 0, width: s.width, height: s.height } : { left: 0, top: 0, width: Math.max(s.still.left + 0.5 * s.still.width, s.ink.left + s.ink.width + 40), height: s.height }),
  play,
};
