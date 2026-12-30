/** A name in white marble, in the rain. The hand wipes it dry; the leaf goes with the wind; once, the rain stops. */
import { clamp, type Rect } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { wideness } from "../night-shutters/wide-land.glsl";
import { RAIN_MARBLE } from "./material";

/** Where the stone stands; `right` 0 = no room beside the soldier, the letters are the marble. Exported for the test. */
export function stoneOf(s: SurfaceScene) {
  const size = s.phone ? 0.72 : clamp(s.height / 540, 0.85, 1.35);
  const inkRight = s.ink.left + s.ink.width;
  const below = Math.min(s.height, ...s.texts.filter((t) => t.top > s.ink.top + s.ink.height * 0.6).map((t) => t.top));
  if (s.phone) return { size, right: s.width + 60, top: s.ink.top - 17, foot: Math.max(s.ink.top + s.ink.height + 8, below - 14), deep: 24 * size };
  const him = Math.min(...s.people.map((p) => p.x));
  const deep = 34 * size;
  const right = Math.min(inkRight + 92 * size, him - deep - 14);
  if (right < inkRight + 12) return { size, right: 0, top: s.ink.top, foot: s.ink.top + s.ink.height, deep };
  return { size, right, top: s.ink.top - 82 * size, foot: Math.max(s.ink.top + s.ink.height + 24 * size, below - 16 * size), deep };
}

/** The night we paint: whole up to the first, gone at the second. On wide pages his own sky begins at the stone (rain-marble-layer.tsx). Exported for the test. */
export const skyOf = (still: Rect, stone: number, size: number): [number, number] => {
  const back = wideness(still);
  return [stone + (60 - 190 * back) * size, stone + (230 - 190 * back) * size];
};

function play({ scene: s, field, bits, time, rng }: Stage): Play {
  const { size, right, top, foot, deep } = stoneOf(s);
  const end = right || s.ink.left + s.ink.width;
  const him = Math.min(...s.people.map((p) => p.x));
  let rain = 1;
  /** The finale: nothing may start a shower while it lasts. */
  let hush = 0;
  /** Seconds the rain still goes on. */
  let falls = 7;
  let run = 0;
  let gust = 0;
  const wave = { x: 0, y: 0, r: 0, much: 0 };
  let gold = 0;
  let last = 0;
  const home = { x: right ? end - (s.phone ? 104 : 42) * size : s.ink.left + s.ink.width * 0.93, y: right ? top + (s.phone ? 8 : 40) * size : s.ink.top - 16 * size, turn: 0.62 };
  const leaf = { ...home, long: (s.phone ? 44 : 60) * size, lift: 0, flat: 1, vx: 0, vy: 0, spin: 0, free: false, age: 0 };
  const smooth = (k: number) => k * k * (3 - 2 * k);
  bits.floor = () => Infinity;
  const only = () => {
    const me = ++last;
    return (go: (k: number) => void) => (k = 1) => {
      if (me === last) go(k);
    };
  };
  const drops = (x: number, y: number, n: number, speed: number, angle: number, wide: number) =>
    bits.throw({ kind: "drop", n, x, y, wide, size: [0.8 * size, 2.6 * size], speed, angle, spread: 1.1, color: [0.62, 0.65, 0.68], life: 0.9 });
  const shower = (seconds: number) => {
    if (hush > 0) return;
    falls = Math.max(falls, seconds);
  };
  const dusk = () => {
    const was = gold;
    if (was > 0) time.over(1.4, (k) => (gold = Math.min(gold, was * (1 - smooth(k)))));
  };
  const letGo = (vx: number, vy: number) => {
    if (leaf.free) return;
    Object.assign(leaf, { free: true, vx, vy, spin: between(rng, 2, 4) * Math.sign(vx || 1), age: 0 });
  };
  /** Another one comes down with the rain and sticks. */
  const next = () => {
    Object.assign(leaf, { free: true, x: home.x - 60 * size, y: -40, vx: 40, vy: 130, spin: -1.4, turn: 2.2, age: -10 });
  };

  return {
    stroke: ({ from, to, speed }) => {
      shower(4);
      field.stroke(from.x, from.y, to.x, to.y, (24 + 7 * Math.min(1, speed / 2000)) * size, 12);
      if (to.x < end && to.y > top && to.y < foot && rng() < 0.4) drops(to.x, to.y + 14 * size, 1, 60 + speed * 0.08, Math.PI / 2, 8);
      const near = Math.hypot(to.x - leaf.x, to.y - leaf.y);
      if (!leaf.free && near < leaf.long * 0.6) {
        // A gentle hand slides it over the stone, a quick one takes it off.
        if (speed > 900) letGo((to.x - from.x) * 22, -60);
        else {
          leaf.x = clamp(leaf.x + (to.x - from.x) * 0.9, 20, end - 14 * size);
          leaf.y = clamp(leaf.y + (to.y - from.y) * 0.9, top + 10, foot - 10);
          leaf.turn += (to.x - from.x) * 0.004;
        }
      }
    },
    click: (go, x, y) => {
      const mine = only();
      dusk();
      hush = 0;
      if (go === 1) {
        // A heavy squall: it strikes the stone there and everything on it runs.
        shower(5);
        Object.assign(wave, { x, y });
        time.over(1.1, (k) => Object.assign(wave, { r: (10 + 210 * (1 - (1 - k) ** 1.8)) * size, much: 1 - k }));
        field.press(x, y, 25 * size, 9);
        // Three heavy runs go down from there and leave their dry lines.
        for (const [dx, long, d] of [[-15, 46, 0.1], [2, 92, 0], [17, 64, 0.2]])
          time.over(1, (k) => field.stroke(x + dx * size, y + (12 + long * Math.max(0, k - 0.1)) * size, x + (dx + 2.5 * Math.sin(k * 7)) * size, y + (12 + long * k) * size, 5 * size, 8), d);
        drops(x, y, 26, 230, -Math.PI / 2, 14 * size);
        time.after(0.09, () => drops(x, y, 14, 150, -Math.PI / 2, 30 * size));
        time.over(2.4, mine((k) => ((run += 0.06 * (1 - k)), (gust = 0.35 * Math.sin(Math.PI * k)))));
      } else if (go === 2) {
        // Wind along the stone: it sweeps the water off, and the leaf goes with it.
        shower(5);
        const y0 = clamp(y, top + 30 * size, foot - 30 * size);
        time.over(0.75, (k) => {
          const at = -60 + (end + 160) * smooth(k);
          const from = -60 + (end + 160) * smooth(Math.max(0, k - 0.09));
          for (const [dy, r] of [[-46, 17], [2, 25], [50, 15]]) field.stroke(from, y0 + dy * size + 9 * Math.sin(from * 0.012 + dy), at, y0 + dy * size + 9 * Math.sin(at * 0.012 + dy), r * size, 10);
          if (k < 1 && at < end) drops(at, y0 + between(rng, -60, 60) * size, 2, 420, -0.1, 20);
          if (at > leaf.x) letGo(420, -150);
        });
        time.over(2.2, mine((k) => (gust = Math.sin(Math.PI * k ** 0.6))));
      } else {
        // The rain stops. A low sun lies on the stone, and nothing moves.
        falls = 0;
        gust = 0;
        hush = 7.5;
        time.over(1.5, mine((k) => (gold = Math.max(gold, smooth(k)))), 0.25);
        time.over(2.2, mine((k) => (gold = 1 - smooth(k))), 6);
        time.after(7.6, mine(() => shower(5)));
      }
    },
    alone: (turn) => {
      if (hush > 0) return;
      shower(turn === 1 ? 6 : 5);
      if (turn > 1) time.over(2, (k) => (gust = 0.3 * Math.sin(Math.PI * k)));
    },
    step: (dt) => {
      falls -= dt;
      hush -= dt;
      const want = falls > 0 ? 1 : 0;
      rain += (want - rain) * (1 - Math.exp(-dt * (want ? 3 : 2.2)));
      if (!want && rain < 0.02) rain = 0;
      run += dt * (rain * 0.9 + 0.1 * Math.min(1, rain * 20));
      if (leaf.free) {
        leaf.age += dt;
        if (leaf.age < 0) {
          // Down to the stone, rocking; there it sticks.
          const k = clamp((leaf.y + 40) / (home.y + 40), 0, 1);
          leaf.y += leaf.vy * dt * (1.15 - 0.5 * k);
          leaf.x = home.x + Math.sin(k * 7) * 44 * size * (1 - k);
          leaf.turn = home.turn + Math.sin(k * 7 + 1) * 0.9 * (1 - k);
          leaf.flat = 1 - 0.55 * Math.abs(Math.sin(k * 6)) * (1 - k);
          leaf.lift = 1 - k ** 3;
          if (k >= 1) Object.assign(leaf, { ...home, free: false, flat: 1, lift: 0 });
        } else {
          leaf.vx += 260 * dt;
          leaf.vy += (90 + 260 * Math.sin(leaf.age * 6)) * dt;
          leaf.x += leaf.vx * dt;
          leaf.y += leaf.vy * dt;
          leaf.turn += leaf.spin * dt;
          leaf.lift = Math.min(1, leaf.age * 5);
          leaf.flat = 0.3 + 0.7 * Math.abs(Math.cos(leaf.age * 5));
          if (leaf.age > 2.6) next();
        }
      }
      return rain > 0 || leaf.free || hush > 0;
    },
    values: () => ({
      uK: size, uStone: [right, top, foot, deep], uFlat: s.phone ? 1 : 0, uSky: skyOf(s.still, end + deep, size), uRidge: [s.phone ? s.width * 4 : him - 6, s.still.top + 0.92 * s.still.height], uRain: rain, uRun: run, uGust: gust, uGold: gold, uWave: [wave.x, wave.y, wave.r, wave.much],
      uLeaf: [leaf.x, leaf.y, leaf.turn, leaf.long], uLift: [leaf.lift, leaf.flat],
    }),
  };
}

export const RAIN_STONE: SurfaceSpec = {
  id: "rain-marble",
  picture: "9oguZXYDMH6X4LOOLiXFf1EtQzP",
  people: [[0.47, 0.525], [0.505, 0.525], [0.51, 0.6], [0.53, 0.655], [0.566, 0.715], [0.592, 0.745], [0.585, 0.765], [0.536, 0.76], [0.53, 0.8], [0.51, 0.84], [0.518, 0.93], [0.462, 0.93], [0.465, 0.86], [0.436, 0.79], [0.442, 0.74], [0.42, 0.68], [0.424, 0.64], [0.455, 0.595], [0.466, 0.575]],
  material: RAIN_MARBLE,
  uniforms: { uK: "float", uStone: "vec4", uFlat: "float", uSky: "vec2", uRidge: "vec2", uRain: "float", uRun: "float", uGust: "float", uGold: "float", uWave: "vec4", uLeaf: "vec4", uLift: "vec2" },
  letters: "mine",
  heal: 7,
  rim: 0.3,
  alone: [9, 14, 24],
  play,
};
