/** Days of Future Past: a splash that hangs in the air because time stands still. It can run on, and it can run back. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { FINGER_MS, type HandAt } from "./hand-at";
import { MATERIAL } from "./material";
import { drift, makeSplash, MOST, pack, pieces, push, THROWN, unitsOf } from "./splash";

export const HAND: HandAt = { x: 0, y: 0, here: false, at: -Infinity };

interface Loose {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  born: number;
}
/** How long what a hand threw hangs in the air, s. */
const HANGS = 7;

function play({ scene: s, time, rng, now, toPeople }: Stage): Play {
  const at = unitsOf(s.ink);
  const { k } = at;
  const clear = [0.05, 0.3, 0.6].every((u) => toPeople(s.ink.left + s.ink.width * u, s.ink.top + s.ink.height * 0.4) > 10 * k);
  // The sheet needs the room beside the title too: where he stands there, only drops hang in the air.
  const beside = [[570, -8], [632, 68]].every(([x, y]) => toPeople(at.x + x * k, at.y + y * k) > 30 * k);
  const whole = s.phone || (clear && beside);
  const inText = (x: number, y: number, r: number) => s.texts.some((t) => x > t.left - r && y > t.top - r && x < t.left + t.width + r && y < t.top + t.height + r);
  const free = (x: number, y: number, r: number) => {
    const [px, py, pr] = [at.x + x * k, at.y + y * k, (r + 5) * k];
    const onTitle = x > -r && x < 499 + r && y > 0 - r && y < 150 + r;
    return !onTitle && toPeople(px, py) > pr && !inText(px, py, pr) && py > pr && px > pr;
  };
  const splash = makeSplash(s.phone, whole, s.ink.top / k, free);
  const ends = new Float32Array(MOST * 4);
  const sizes = new Float32Array(MOST * 2);
  const loose: Loose[] = [];
  const eye = { yaw: 0, pitch: 0 };
  const knock = { x: 0, y: 0, r: 0, much: 0 };
  let trail = 0;
  let [t, sway, runs, knocks, flow, homeAt] = [0, 0, 0, 0, 0, Infinity];

  /** Time goes to `to` seconds after the moment: `how` bends the way. */
  const go = (mine: number, to: number, seconds: number, how: (k: number) => number, delay: number) => {
    let from = NaN;
    time.over(seconds, (q) => {
      if (mine !== runs) return;
      if (Number.isNaN(from)) from = t;
      t = from + (to - from) * how(q);
    }, delay);
  };
  const straight = (q: number) => q;
  /** Fast at first, then slower and slower until it stands. */
  const freeze = (q: number) => 1 - (1 - q) ** 2.4;
  const touch = () => {
    homeAt = now() + 4.2;
    time.after(4.25, () => undefined);
    time.after(FINGER_MS / 1000 + 0.1, () => undefined);
  };
  const fling = (x: number, y: number, n: number, speed: number, dir?: number) => {
    for (let i = 0; i < n; i++) {
      const a = dir === undefined ? rng() * Math.PI * 2 : dir + between(rng, -0.7, 0.7);
      const v = speed * between(rng, 0.25, 1);
      loose.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 2.2 + 11 * rng() ** 2.2, born: now() });
    }
    if (loose.length > THROWN) loose.splice(0, loose.length - THROWN);
    time.after(HANGS, () => undefined);
  };
  const hit = (x: number, y: number) => {
    const mine = ++knocks;
    time.over(0.9, (q) => mine === knocks && Object.assign(knock, { x, y, r: 520 * k * q, much: (1 - q) ** 1.2 }));
  };

  return {
    stroke: ({ from, to, speed }) => {
      const [x, y] = [(to.x - at.x) / k, (to.y - at.y) / k];
      const long = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      const much = Math.min(1500, speed / k) * 0.2 + 26;
      const [dx, dy] = [(to.x - from.x) / long, (to.y - from.y) / long];
      push(splash.beads, t, eye.yaw, eye.pitch, x, y, dx * much, dy * much, 92, 80);
      // Drops come off the hand all along its way, also when it is so fast that few events arrive.
      trail += long / k;
      const many = Math.min(9, Math.floor(trail / 34));
      trail -= many * 34;
      for (let i = 0; i < many; i++) {
        const q = (i + rng()) / many;
        fling((from.x + (to.x - from.x) * q - at.x) / k, (from.y + (to.y - from.y) * q - at.y) / k, 1, 90 + much * 0.7, Math.atan2(dy, dx));
      }
      touch();
    },
    click: (kind, px, py) => {
      const [x, y] = [(px - at.x) / k, (py - at.y) / k];
      const mine = ++runs;
      hit(px, py);
      touch();
      fling(x, y, kind === 1 ? 15 : 9, 760);
      push(splash.beads, t, eye.yaw, eye.pitch, x, y, 0, 0, 190, 420);
      if (kind === 1) go(mine, 0, 0.5, freeze, 0);
      else if (kind === 2) {
        // Time runs for a moment, stops dead, and is taken back.
        go(mine, 0.36, 0.36, straight, 0.05);
        go(mine, 0, 1.3, (q) => q * q * (3 - 2 * q), 1.35);
      } else {
        // All of it falls. Silence. Then the same second once more, backwards.
        go(mine, 1.25, 1.2, straight, 0.06);
        go(mine, 0, 2.4, freeze, 1.8);
      }
    },
    alone: (turn) => {
      const mine = ++runs;
      if (turn % 2 === 1) {
        // We walk round it, half a step there and back.
        const much = turn === 1 ? 0.34 : between(rng, 0.2, 0.3) * (rng() < 0.5 ? -1 : 1);
        time.over(turn === 1 ? 2.6 : 3.4, (q) => (sway = q >= 1 ? 0 : much * Math.sin(Math.PI * q * q * (3 - 2 * q)) ));
      } else {
        // Time slips by the blink of an eye.
        go(mine, 0.1, 0.14, straight, 0);
        go(mine, 0, 0.9, (q) => q * q * (3 - 2 * q), 0.5);
      }
    },
    step: (dt) => {
      const hand = HAND.here && performance.now() - HAND.at < (s.phone ? FINGER_MS : 1e9);
      const want = { yaw: hand ? clamp((HAND.x / s.width - 0.32) * 0.95, -0.4, 0.42) : 0, pitch: hand ? clamp((HAND.y / s.height - 0.45) * 0.22, -0.12, 0.12) : 0 };
      const e = 1 - Math.exp(-dt * 5);
      eye.yaw += (want.yaw - eye.yaw) * e;
      eye.pitch += (want.pitch - eye.pitch) * e;
      let moves = Math.abs(want.yaw - eye.yaw) > 0.0008 || Math.abs(want.pitch - eye.pitch) > 0.0008;
      if (drift(splash.beads, dt, now() > homeAt)) moves = true;
      for (const d of loose) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        const slow = Math.exp(-dt * 7);
        d.vx *= slow;
        d.vy *= slow;
        if (Math.hypot(d.vx, d.vy) > 3 || now() - d.born > HANGS - 0.9) moves = true;
      }
      while (loose.length && now() - loose[0].born > HANGS) loose.shift();
      if (moves || t !== 0) flow += dt;
      return moves;
    },
    values: () => {
      const yaw = eye.yaw + sway;
      const n = pieces(splash, t, yaw, eye.pitch, at, ends, sizes);
      sizes.fill(0, n * 2);
      loose.forEach((d, i) => {
        const o = MOST - THROWN + i;
        const y = d.y + 750 * t * t;
        const [x0, y0] = [at.x + (d.x + yaw * 40) * k, at.y + y * k];
        const left = clamp((HANGS - (now() - d.born)) / 0.8, 0, 1);
        const size = d.r * k * left * Math.min(1, (now() - d.born) / 0.08 + 0.3);
        // Still flying it is drawn out.
        ends.set([x0, y0, x0 - d.vx * 0.022 * k, y0 - d.vy * 0.022 * k], o * 4);
        sizes.set(pack(size, size * 0.7, d.r < 8 ? 3 : 1), o * 2);
      });
      return {
        uK: k, uEnds: Array.from(ends), uSizes: Array.from(sizes), uTurn: yaw, uFlow: [0, 750 * t * t * k], uDrift: [flow * 14 * k, flow * 9 * k],
        uKnock: [knock.x, knock.y, knock.r, knock.much],
        uGround: s.phone ? [s.still.top + s.still.height * 0.72, s.still.top + s.still.height * 0.98] : whole ? [s.still.left + 0.2 * s.still.width, s.still.left + 0.34 * s.still.width] : [-20, -10],
      };
    },
  };
}

export const STILL_WATER: SurfaceSpec = {
  id: "still-water", picture: "8p0l3xRpVH3CHm6LKoXZdFlWaAm",
  people: [[0.1, 1], [0.135, 0.85], [0.155, 0.74], [0.2, 0.7], [0.28, 0.63], [0.36, 0.55], [0.34, 0.5], [0.322, 0.46], [0.33, 0.38], [0.355, 0.33], [0.36, 0.22], [0.385, 0.1], [0.42, 0], [0.55, 0], [0.575, 0.12], [0.59, 0.34], [0.625, 0.45], [0.58, 0.56], [0.7, 0.66], [0.79, 0.83], [0.83, 1]],
  material: MATERIAL,
  uniforms: { uK: "float", uEnds: `vec4[${MOST}]`, uSizes: `vec4[${MOST / 2}]`, uTurn: "float", uFlow: "vec2", uDrift: "vec2", uKnock: "vec4", uGround: "vec2" },
  letters: "mine", heal: 1, rim: 0, alone: [0.5, 16, 28], follow: true, play,
};
