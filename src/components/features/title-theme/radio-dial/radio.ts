/** Mockingjay - Part 1: an old radio tuned to the thirteenth district. */
import { clamp, smoothstep } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { DISTRICTS, MOST_WAVES, RADIO_MATERIAL } from "./radio.glsl";

/** The left end of the fire and she herself, shares of the still's width. */
const FIRE = 0.405;
export const SHE = 0.7;
/** The dead one, and the one that sends. */
const DEAD = 12;
export const HOME = 13;

/** How well a place on the scale is heard, 0..1: `v` 1 = the first district. The thirteenth is near and loud, the others are far away, one is silent. */
export function heard(v: number): number {
  const no = clamp(Math.round(v), 1, DISTRICTS);
  const near = Math.exp(-(((v - no) / 0.17) ** 2));
  return no === DEAD ? 0 : near * (no === HOME ? 1 : 0.62);
}

export function placeOf(s: SurfaceScene) {
  const k = clamp(s.ink.width / 500, 0.6, 1.3);
  const right = s.ink.left + s.ink.width;
  const bottom = s.ink.top - (s.phone ? 35 : 41) * k;
  const top = s.phone ? bottom - 74 * k : Math.max(20 * k, bottom - 168 * k);
  const end = s.phone ? s.width + 40 : Math.max(right + 34 * k, s.still.left + FIRE * s.still.width);
  const glass = [s.phone ? -30 : -40 * k, top, s.phone ? end : end - 24 * k, bottom] as const;
  const first = s.phone ? 22 : s.ink.left + 14 * k;
  const step = ((s.phone ? s.width - 24 : end - 82 * k) - first) / (DISTRICTS - 1);
  const free = end - right;
  const r = Math.min(60 * k, free * 0.23);
  const knob = !s.phone && r > 30 * k ? { x: right + free * 0.48, y: s.ink.top + s.ink.height * 0.72, r } : { x: 0, y: 0, r: 0 };
  return { k, glass, top: s.phone ? top - 19 * k : -999, first, step, knob, edge: s.phone ? s.width + 200 : end + 20 * k, num: Math.min(step * 0.62, (bottom - top) * 0.25) };
}

function play({ scene: s, field, bits, time, rng, now }: Stage): Play {
  const at = placeOf(s);
  const { k } = at;
  const xOf = (v: number) => at.first + (v - 1) * at.step;
  const vOf = (x: number) => clamp(1 + (x - at.first) / at.step, 0.45, HOME + 0.4);
  let [v, speed, goal, clock, homeAt] = [HOME, 0, HOME, 0, -1];
  let [noise, cold, jolt, seed, seedAt] = [0, 0, 0, 0, 0];
  let [power, front, fire, burn] = [1, 0, 0, 0];
  const lit = new Array<number>(DISTRICTS).fill(0);
  lit[HOME - 1] = 1;
  let waves: { x: number; y: number; at: number; much: number }[] = [];

  const wave = (x: number, y: number, much: number) => {
    waves.push({ x, y, at: now(), much });
    if (waves.length > MOST_WAVES) waves.shift();
    time.over(1.5, () => undefined);
  };
  /** The needle is held somewhere; `seconds` later it looks for its station again. */
  const tune = (to: number, seconds: number) => {
    goal = to;
    homeAt = clock + seconds;
  };
  const embers = (n: number) => {
    const x = Math.min(s.width, s.still.left + 0.43 * s.still.width);
    bits.throw({ kind: "spark", n, x, y: s.still.top + 0.25 * s.still.height, wide: 60 * k, size: [1.2 * k, 3.2 * k], speed: 420 * k, angle: Math.PI * 1.06, spread: 0.5, color: [1, 0.55, 0.16], life: 1.5 });
  };

  return {
    stroke: ({ from, to }) => {
      if (fire > 0) return;
      field.stroke(from.x, from.y, to.x, to.y, 21 * k, 7);
      tune(vOf(to.x), 2.6);
    },
    click: (go, x, y) => {
      wave(x, y, 1);
      if (go === 1) {
        // A knock on the set: the needle jumps, the lamps wink, the station is lost for a moment.
        jolt = 1;
        speed -= 34;
        homeAt = clock + 0.5;
        goal = HOME;
        time.over(0.5, (u) => (power = 1 - 0.5 * Math.sin(Math.PI * u)));
      } else if (go === 2) {
        // One district after the other joins in, up to the last one.
        tune(1, 0.45);
        for (let i = 0; i < DISTRICTS; i++) {
          if (i + 1 === DEAD) continue;
          time.after(0.5 + i * 0.1, () => {
            lit[i] = 1.5;
            goal = i + 1;
            homeAt = clock + 0.5;
            if (i % 3 === 0) wave(xOf(i + 1), at.glass[3], 0.7);
          });
          if (i + 1 !== HOME) time.over(1.6, (u) => (lit[i] = 1.5 * (1 - u)), 3 + i * 0.05);
        }
      } else {
        // The power is cut. Then the picture's fire comes through the glass.
        jolt = 0.8;
        time.over(0.35, (u) => (power = 1 - 0.93 * u));
        time.over(1.15, (u) => {
          front = 1.2 * (1 - (1 - u) ** 2);
          fire = Math.min(1, u * 5);
        }, 0.75);
        for (let i = 0; i < 4; i++) time.after(0.8 + i * 0.4, () => {
          embers(14);
          wave(xOf(HOME - i * 4), at.glass[3], 1);
        });
        time.over(0.9, (u) => (power = 0.07 + 0.93 * u), 2.2);
        time.over(1.5, (u) => (fire = 1 - u), 2.9);
        time.over(3.7, (u) => (burn = u * 3.7), 0.7);
      }
    },
    alone: (turn) => {
      // It drifts off, hisses, and is found again.
      tune(turn === 0 ? HOME - 3.4 : HOME - 0.6 - 0.8 * rng(), turn === 0 ? 0.45 : 0.3);
    },
    step: (dt) => {
      clock += dt;
      if (homeAt >= 0 && clock >= homeAt) {
        goal = HOME;
        homeAt = -1;
      }
      // A needle on a string: quick, with a little swing.
      speed += (goal - v) * 190 * dt - speed * 19 * dt;
      v = clamp(v + speed * dt, 0.4, HOME + 0.45);
      const still = Math.abs(goal - v) < 0.004 && Math.abs(speed) < 0.03;
      if (still) [v, speed] = [goal, 0];
      jolt = Math.max(0, jolt - dt * 1.7);
      const clear = heard(v);
      const want = Math.min(1, Math.max(1 - clear, jolt) * (0.75 + 0.02 * Math.abs(speed)));
      noise += (want - noise) * (1 - Math.exp(-dt * (want > noise ? 16 : 7)));
      const far = Math.round(v) < DEAD ? smoothstep(0.2, 0.5, clear) : 0;
      cold += (far - cold) * (1 - Math.exp(-dt * 9));
      if (noise < 0.006 && want === 0) noise = 0;
      if (cold < 0.006 && far === 0) cold = 0;
      // The snow changes twelve times a second: faster only costs.
      if (noise > 0 && clock > seedAt) {
        seedAt = clock + 1 / 12;
        seed = Math.floor(rng() * 512) / 8;
      }
      return !still || noise > 0 || cold > 0 || homeAt >= 0 || jolt > 0;
    },
    values: () => {
      const t = now();
      waves = waves.filter((w) => t - w.at < 1.5);
      const four = waves.map((w) => {
        const u = (t - w.at) / 1.5;
        return [w.x, w.y, 620 * k * u, w.much * (1 - u) ** 1.6];
      });
      while (four.length < MOST_WAVES) four.push([0, 0, 0, 0]);
      return {
        uK: k, uGlass: [...at.glass], uScale: [at.first, at.step], uNum: at.num, uNeedle: xOf(v), uNoise: noise, uCold: cold, uSeed: seed,
        uPower: power, uFire: [front, fire], uBurn: burn, uKnob: [at.knob.x, at.knob.y, at.knob.r, (v - HOME) * 0.42 + 0.5], uLit: lit, uWave: four.flat(), uEnd: [at.edge, at.top],
      };
    },
  };
}

export const RADIO_DIAL: SurfaceSpec = {
  id: "radio-dial",
  picture: "nuz3ZqfqkCBiiQ4H6s8sbbf4dVJ",
  people: [
    [0.632, 0.175], [0.655, 0.17], [0.675, 0.15], [0.705, 0.13], [0.735, 0.16], [0.748, 0.27], [0.79, 0.36], [0.812, 0.45], [0.815, 0.6], [0.825, 0.72], [0.83, 0.86],
    [0.8, 0.93], [0.8, 1], [0.62, 1], [0.62, 0.92], [0.585, 0.86], [0.592, 0.7], [0.597, 0.55], [0.598, 0.42], [0.64, 0.36], [0.655, 0.3],
  ],
  material: RADIO_MATERIAL,
  uniforms: {
    uK: "float", uGlass: "vec4", uScale: "vec2", uNum: "float", uNeedle: "float", uNoise: "float", uCold: "float", uSeed: "float", uPower: "float", uFire: "vec2", uBurn: "float",
    uKnob: "vec4", uLit: `float[${DISTRICTS}]`, uWave: `vec4[${MOST_WAVES}]`, uEnd: "vec2",
  },
  letters: "mine", heal: 11, rim: 0, alone: [0.4, 16, 28],
  play,
};
