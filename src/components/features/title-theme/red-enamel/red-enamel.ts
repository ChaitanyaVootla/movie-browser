/** INVINCIBLE: a bright, clean comic title that gets a fat red splash with every go, and worse each time. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { MATERIAL } from "./material";
import { MOST_RUNS, MOST_SPLATS, Paint } from "./paint";

/** His fist is the first of him from the left, in shares of the still. */
const HIM = 0.585;
const RED = [0.72, 0.03, 0.05] as const;

/** How far to the right the red may go, and whether the still's own rock is ours to draw. */
export function reachOf(s: SurfaceScene) {
  const end = s.phone ? s.width + 260 : s.still.left + HIM * s.still.width;
  const free = s.phone || end > s.ink.left + s.ink.width + 60;
  return { end: free ? end : s.width + 260, free, k: clamp(s.ink.width / 500, 0.6, 1.4) };
}

const ease = (t: number) => t * t * (3 - 2 * t);

function play({ scene: s, field, bits, time, rng, toLetters, toPeople }: Stage): Play {
  const { end, free, k } = reachOf(s);
  const { ink } = s;
  const under = s.texts.filter((t) => t.top > ink.top + ink.height * 0.6);
  const textTop = under.reduce((m, t) => Math.min(m, t.top), s.height);
  const paint = new Paint(rng, toLetters, (x) => (under.some((t) => x > t.left - 14 && x < t.left + t.width + 14) ? textTop - 4 : s.height - 30));
  const jolt = { x: 0, y: 0 };
  const gleam = { x: -999, much: 0 };
  let [flood, wipe, hits, late] = [-400, -400, 0, 0];

  const drops = (x: number, y: number, n: number, speed: number, angle = -Math.PI / 2, spread = 1.7) => {
    bits.throw({ kind: "drop", n, x, y, wide: 14 * k, size: [1.4 * k, 5.5 * k], speed, angle, spread, color: RED });
    time.after(0.05, () => bits.throw({ kind: "drop", n: Math.ceil(n / 2), x, y, wide: 40 * k, size: [1.2 * k, 3.4 * k], speed: speed * 0.6, angle, spread, color: RED }));
  };
  const shake = (px: number) => {
    const me = ++hits;
    const turn = rng() * 6.28;
    time.over(0.42, (t) => me === hits && Object.assign(jolt, { x: Math.cos(turn) * px * (1 - t) ** 2 * Math.cos(t * 22), y: Math.sin(turn) * px * (1 - t) ** 2 * Math.cos(t * 22) }));
  };
  const hit = (x: number, y: number, r: number, runs: number, far: number) => {
    const room = Math.min(toPeople(x, y), end - x);
    const size = free ? Math.min(r, Math.max(26, room * 0.75)) : r;
    const splat = paint.splash(x, y, size, runs, far);
    const seed = splat.seed;
    time.over(0.24, (t) => splat.seed === seed && (splat.open = Math.max(0.02, 1 - (1 - t) ** 3 * Math.cos(t * 7))));
    shake(5 * k * Math.min(1.6, r / 70));
    drops(x, y, 16, 420 * k);
  };
  /** Poured over from above until all is red, then wiped clean in one go; a gleam, a breath, and it starts again. */
  const bucket = () => {
    const me = ++late;
    const mine = (run: (t: number) => void) => (t: number) => me === late && run(t);
    wipe = -400;
    time.over(0.85, mine((t) => (flood = -160 + (s.height + 330) * t ** 1.35)));
    for (let i = 0; i < 6; i++) time.after(0.12 + i * 0.1, () => me === late && drops(between(rng, 0.05, 0.9) * Math.min(end, s.width), flood + 60, 6, 240, Math.PI / 2, 0.7));
    const [a, b] = [-60, Math.min(end, s.width) + 0.3 * s.height + 80];
    time.over(0.62, mine((t) => {
      wipe = a + (b - a) * ease(t);
      if (t < 1) return;
      paint.clear();
      flood = wipe = -400;
    }), 1.12);
    time.over(0.9, mine((t) => Object.assign(gleam, { x: ink.left - 60 + (ink.width + 0.45 * s.height + 200) * t, much: t < 1 ? 1 : 0 })), 1.75);
    time.after(3.4, () => me === late && paint.count === 0 && own(0));
  };
  /** The places it hits by itself: on the title's right half first, where it shows most. */
  const places = [[1.03, 0.12, 104, 9], [0.07, 0.78, 62, 5], [0.55, -0.12, 72, 6], [1.22, 0.8, 74, 5]] as const;
  const own = (i: number, quiet = false) => {
    const [u, v, r, runs] = places[i % places.length];
    const [x, y] = [Math.min(ink.left + u * ink.width, s.width - 40), ink.top + v * ink.height];
    if (quiet) paint.splash(x, y, r * k, runs, 330 * k).open = 1;
    else hit(x, y, r * k, runs, (i ? 170 : 330) * k);
  };

  // The first picture is already the finished one: one hit, long run down.
  own(0, true);
  for (let i = 0; i < 700 && paint.step(1 / 60); i++);

  return {
    stroke: ({ from, to, speed }) => {
      field.stroke(from.x, from.y, to.x, to.y, (15 + 10 * Math.min(1, speed / 1800)) * k, 10);
      if (speed > 900 && rng() < 0.4) drops(to.x, to.y, 2, speed * 0.3, Math.atan2(to.y - from.y, to.x - from.x), 0.5);
    },
    click: (go, x, y) => {
      if (go === 1) hit(x, y, 74 * k, 6, 190 * k);
      else if (go === 2) {
        // Worse: a fat one and two that follow.
        hit(x, y, 112 * k, 9, 270 * k);
        time.after(0.16, () => hit(x + between(rng, 100, 150) * k, y - between(rng, 20, 60) * k, 56 * k, 4, 180 * k));
        time.after(0.3, () => hit(x - between(rng, 110, 160) * k, y + between(rng, 0, 50) * k, 46 * k, 3, 150 * k));
      } else {
        hit(x, y, 90 * k, 6, 200 * k);
        bucket();
      }
    },
    alone: (turn) => {
      if (paint.count < 4) own(turn);
      else {
        const old = paint.splats[Math.floor(rng() * MOST_SPLATS)];
        if (old.r > 0) paint.run(old.x + between(rng, -0.4, 0.4) * old.r, old.y + old.r * 0.3, 8 * k, between(rng, 90, 200) * k, 0);
      }
    },
    step: (dt) => paint.step(dt),
    values: () => ({
      uJolt: [jolt.x, jolt.y], uGleam: [gleam.x, gleam.much], uFlood: flood, uWipe: wipe, uEnd: end, uPage: free ? 1 : 0,
      uSplat: paint.splats.flatMap((p) => [p.x, p.y, p.r, p.seed]), uOpen: paint.splats.map((p) => p.open),
      uRun: paint.runs.flatMap((r) => [r.x, r.from, r.y, r.r]),
    }),
  };
}

export const RED_ENAMEL: SurfaceSpec = {
  id: "red-enamel", picture: "gf4nz0hllCCEFHKpADXtDUU1a8X",
  people: [[0.592, 0.3], [0.62, 0.22], [0.665, 0.2], [0.67, 0.14], [0.72, 0.135], [0.725, 0.2], [0.755, 0.25], [0.745, 0.3], [0.77, 0.42], [0.83, 0.44], [0.84, 0.5], [0.76, 0.58], [0.71, 0.62], [0.6, 0.61], [0.53, 0.58], [0.5, 0.5], [0.6, 0.45], [0.6, 0.37]],
  material: MATERIAL,
  uniforms: { uJolt: "vec2", uGleam: "vec2", uFlood: "float", uWipe: "float", uEnd: "float", uPage: "float", uSplat: `vec4[${MOST_SPLATS}]`, uOpen: `float[${MOST_SPLATS}]`, uRun: `vec4[${MOST_RUNS}]` },
  letters: "mine", heal: 7, rim: 0.35, alone: [0.8, 10, 22],
  area: (s) => (s.phone ? { left: 0, top: Math.max(0, s.ink.top - 150), width: s.width, height: s.height } : { left: 0, top: 0, width: Math.min(s.width, reachOf(s).end + 10), height: s.height }),
  play,
};
