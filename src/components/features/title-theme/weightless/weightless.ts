/** Gravity: nothing holds anything. What the hand pushes floats on and turns, and finds its place only much later. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { MATERIAL } from "./material";
import { axes, body, EDGE, float, LETTERS, shove, WRECKS, WRECKS_PHONE, type Body } from "./orbit";

const TAU = Math.PI * 2;
const N = WRECKS.length;
/** The sun in the still. */
const SUN = { x: 0.405, y: 0.308 };

function play({ scene: s, time, rng, toPeople }: Stage): Play {
  const { ink } = s;
  const k = ink.width / 500;
  const at = (x: number, y: number) => [ink.left + x * k, ink.top + y * k] as const;
  const radius = EDGE.r * s.still.width;
  const earth = [s.still.left + EDGE.x * s.still.width - radius, s.still.top + EDGE.y * s.still.height, radius, 0];
  const middle = ink.top + ink.height / 2;
  /** Where the Earth's edge is at the title's height. */
  const edge = earth[0] + Math.sqrt(Math.max(0, radius ** 2 - (middle - earth[1]) ** 2));
  const letters = LETTERS.map(([a, b, c, d]) => body((250 * (a + b)), ((c + d) / 2) * (ink.height / k), 1));
  const free = (x: number, y: number, r: number) => {
    const [px, py] = at(x, y);
    const text = s.texts.some((t) => px > t.left - r && px < t.left + t.width + r && py > t.top - r && py < t.top + t.height + r);
    return px > r * 0.4 && px < s.width - r * 0.4 && py > r && py < s.height - r && !text && toPeople(px, py) > r + 8 * k;
  };
  const wrecks = (s.phone ? WRECKS_PHONE : WRECKS).filter(([x, y, a, b]) => free(x, y, Math.hypot(a, b) * k));
  const bits = wrecks.map(([x, y, a, b, , , rest]) => body(x, y, clamp(Math.hypot(a, b) / 26, 0.55, 1.6), rest));
  /** Whole turns a script adds to a letter: they always end where they began. */
  const whole = letters.map(() => 0);
  let [day, goal, run, swarm, swarms, roll] = [0, 0, 0, -1, 0, 0];

  const turnOnce = (i: number, seconds: number, delay: number, way = 1) => {
    let last = 0;
    time.over(seconds, (q) => {
      const e = q * q * (3 - 2 * q);
      whole[i] = q >= 1 ? Math.round((whole[i] + (e - last) * way) * 1e3) / 1e3 : whole[i] + (e - last) * way;
      last = e;
    }, delay);
  };
  /** Everything near is pushed away from here; `strong` in units a second. */
  const blast = (x: number, y: number, strong: number, wide: number) => {
    const push = (b: Body, spin: number) => {
      const [dx, dy] = [b.x + b.ox - x, b.y + b.oy - y];
      const d = Math.hypot(dx, dy) || 1;
      const m = strong * Math.exp(-d / wide) + strong * 0.12;
      shove(b, (dx / d) * m, (dy / d) * m, (-dy / d) * m * spin * 0.7, (dx / d || 1) * m * spin, between(rng, -0.4, 0.4) * m * spin);
    };
    letters.forEach((b) => push(b, 0.016));
    bits.forEach((b) => push(b, 0.022));
  };
  const nearest = (x: number) => letters.reduce((best, b, i) => (Math.abs(b.x - x) < Math.abs(letters[best].x - x) ? i : best), 0);

  return {
    stroke: ({ from, to, speed }) => {
      const long = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      const [dx, dy] = [(to.x - from.x) / long, (to.y - from.y) / long];
      const much = Math.min(1, speed / k / 1400) * 74 + 5;
      const [ax, ay] = [(from.x - ink.left) / k, (from.y - ink.top) / k];
      const reach = (b: Body, wide: number) => {
        // The way of the hand, not only where it was seen: a fast one has few events.
        const [px, py] = [b.x + b.ox - ax, b.y + b.oy - ay];
        const along = clamp(px * dx + py * dy, 0, long / k);
        const [ex, ey] = [px - dx * along, py - dy * along];
        const near = 1 - Math.hypot(ex, ey) / wide;
        return near > 0 ? { near: near ** 0.7, side: ex * -dy + ey * dx } : null;
      };
      const push = (b: Body, wide: number, spin: number) => {
        const hit = reach(b, wide);
        if (!hit) return;
        const m = much * hit.near;
        const side = clamp(hit.side / 20, -1, 1);
        shove(b, dx * m - dy * side * m * 0.35, dy * m + dx * side * m * 0.35, -dy * m * spin * 0.8, dx * m * spin, side * m * spin * 0.35);
      };
      letters.forEach((b) => push(b, 62, 0.017));
      bits.forEach((b) => push(b, 70, 0.028));
    },
    click: (kind, px, py) => {
      const [x, y] = [(px - ink.left) / k, (py - ink.top) / k];
      const mine = ++run;
      if (kind === 1) {
        blast(x, y, 118, 130);
        turnOnce(nearest(x), 2.6, 0.05);
      } else if (kind === 2) {
        // The wreckage comes round again: a silent storm of splinters, and what it meets begins to tumble.
        blast(x, y, 46, 130);
        const one = ++swarms;
        const far = (s.width / k + 1300) * 1.05;
        time.over(1.7, (q) => one === swarms && (swarm = q >= 1 ? -1 : q * far), 0.12);
        const passes = (b: Body, spin: number) => {
          const when = 0.12 + (1.7 * (b.x + ink.left / k + 150)) / far;
          time.after(clamp(when, 0.1, 1.6), () => shove(b, between(rng, 50, 105), between(rng, -34, 52), between(rng, -1, 1) * spin, between(rng, 0.7, 1.3) * spin, between(rng, -0.5, 0.5) * spin));
        };
        letters.forEach((b) => passes(b, 1.35));
        bits.forEach((b) => passes(b, 2.2));
        turnOnce(nearest(rng() * 500), 2.2, 0.7);
      } else {
        // The sun comes up over all of it: day rolls across the Earth, each letter turns once round in the light.
        blast(x, y, 62, 150);
        goal = 1;
        time.after(3.1, () => mine === run && (goal = 0));
        letters.forEach((_, i) => turnOnce(i, 2.1, 0.25 + (letters.length - 1 - i) * 0.24, -1));
      }
      if (kind !== 3) goal = 0;
    },
    alone: (turn) => {
      // A breath goes through all of it.
      letters.forEach((b, i) => time.after(i * 0.13, () => shove(b, between(rng, 3, 9), between(rng, -9, 5), between(rng, -0.14, 0.14), (turn === 1 ? 0.5 : 0.34) * (turn % 2 ? 1 : -1), between(rng, -0.07, 0.07))));
      bits.forEach((b) => shove(b, between(rng, -10, 12), between(rng, -12, 6), between(rng, -0.6, 0.6), between(rng, 0.4, 1), between(rng, -0.5, 0.5)));
      if (turn % 3 === 2) turnOnce(4, 3, 0.6);
    },
    step: (dt) => {
      let moves = float(letters, dt, true);
      if (float(bits, dt, false)) moves = true;
      if (day !== goal) {
        day = goal > day ? Math.min(goal, day + dt / 1.9) : Math.max(goal, day - dt / 3.2);
        roll += dt * 9;
        moves = true;
      }
      return moves;
    },
    values: () => {
      const [letAt, letX, letY, wreckAt, wreckSize, wreckX, wreckY]: number[][] = [[], [], [], [], [], [], []];
      letters.forEach((b, i) => {
        const [X, Y] = axes(b.turn[0], b.turn[1] + whole[i] * TAU, b.turn[2]);
        letAt.push(...at(b.x + b.ox, b.y + b.oy), 0, 0);
        letX.push(...X, 0);
        letY.push(...Y, 0);
      });
      for (let i = 0; i < N; i++) {
        const [w, b] = [wrecks[i], bits[i]];
        if (!w) {
          [wreckAt, wreckSize, wreckX, wreckY].forEach((l) => l.push(0, 0, 0, 0));
          continue;
        }
        const [X, Y] = axes(...b.turn);
        const [, , a, h, c, kind] = w;
        wreckAt.push(...at(b.x + b.ox, b.y + b.oy), kind, 1);
        wreckSize.push(a * k, h * k, Math.max(0.5, c * k), Math.hypot(a, h, c) * k * 1.3 + 2);
        wreckX.push(...X, i * 7.3);
        wreckY.push(...Y, 0);
      }
      const e = day * day * (3 - 2 * day);
      // As much day at rest as there is room for between the title and the edge.
      const band = clamp(edge - (ink.left + ink.width) - 74 * k, 8 * k, 120 * k);
      return {
        uK: k, uEarth: earth, uGround: edge > 60 * k ? 1 : 0, uDay: e, uRoll: roll,
        uTerm: [band, clamp(band * 0.5, 14 * k, 46 * k), ink.top - 150 * k, ink.top - 30 * k],
        uSunAt: [s.still.left + SUN.x * s.still.width, s.still.top + SUN.y * s.still.height],
        uSwarm: [Math.max(0, swarm), swarm < 0 ? 0 : 1], uBox: LETTERS.flat(),
        uLetAt: letAt, uLetX: letX, uLetY: letY, uWreckAt: wreckAt, uWreckSize: wreckSize, uWreckX: wreckX, uWreckY: wreckY,
      };
    },
  };
}

const px = (x: number, y: number): [number, number] => [x / 1280, y / 720];

export const WEIGHTLESS: SurfaceSpec = {
  id: "weightless", picture: "bPEmabzC7hRJl0VUpksgJPR7coV",
  // Both of them and the line between them.
  people: [px(765, 215), px(772, 200), px(802, 186), px(850, 190), px(880, 176), px(902, 190), px(950, 232), px(975, 240), px(985, 214), px(1030, 198), px(1096, 197), px(1102, 180), px(1136, 152), px(1216, 200), px(1274, 264), px(1266, 286), px(1245, 302), px(1190, 278), px(1130, 252), px(1098, 220), px(1040, 210), px(992, 232), px(988, 262), px(1052, 330), px(1054, 376), px(1012, 388), px(1062, 470), px(1100, 520), px(1096, 547), px(1068, 547), px(1052, 540), px(1052, 576), px(1026, 584), px(998, 548), px(944, 490), px(914, 444), px(890, 464), px(858, 456), px(818, 400), px(804, 330), px(798, 304), px(764, 300)],
  material: MATERIAL,
  uniforms: {
    uK: "float", uEarth: "vec4", uGround: "float", uDay: "float", uRoll: "float", uTerm: "vec4", uSunAt: "vec2", uSwarm: "vec2", uBox: "vec4[7]", uLetAt: "vec4[7]", uLetX: "vec4[7]", uLetY: "vec4[7]",
    uWreckAt: `vec4[${N}]`, uWreckSize: `vec4[${N}]`, uWreckX: `vec4[${N}]`, uWreckY: `vec4[${N}]`,
  },
  letters: "mine", heal: 1, rim: 0, alone: [0.4, 25, 36], follow: true, play,
};
