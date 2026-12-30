/** Whiplash: a gigantic cymbal that rocks on its stand, rings in waves of light, throws its sweat off, and falls dead silent. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { MATERIAL, MOST_WAVES } from "./material";
import { stand } from "./stand";
import { leaning, onPlate, onScreen, Swing, type Basis, type Vec3 } from "./swing";

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** From the plate's own directions to the screen's. */
const outOf = (b: Basis, [x, y, z]: Vec3): Vec3 => [0, 1, 2].map((i) => b.u[i] * x + b.v[i] * y + b.n[i] * z) as unknown as Vec3;

function play({ scene: s, field, bits, time, rng }: Stage): Play {
  const k = clamp(s.ink.width / 500, 0.52, 1.35);
  const plate = stand(s.width, s.ink, s.phone);
  const lamps = plate.lamps.map((l) => outOf(plate.at, l));
  const swing = new Swing();
  /** On a phone the title is on the far side and the texts are close below it: it rocks less there. */
  const free = s.phone ? 0.3 : 1;
  const waves = Array.from({ length: MOST_WAVES }, () => ({ x: 0, y: 0, age: 9, much: 0, hop: 0 }));
  const red = { x: 0, y: 0, r: 0, much: 0 };
  const hush = { much: 0, x: 0, y: 0, far: 0 };
  let [turn, sizzle, glow, dry, frozen, roll] = [0, 0, 0, 0, false, 0];

  /** The point of the plate under (or nearest to) a point of the screen, in radii. */
  const under = (x: number, y: number, least = 0) => {
    const q = onPlate(leaning(plate.at, swing.x, swing.y), { x: (x - plate.x) / plate.r, y: (y - plate.y) / plate.r });
    const r = Math.hypot(q.x, q.y) || 1e-3;
    const to = clamp(r, least, 0.96);
    return { x: (q.x / r) * to, y: (q.y / r) * to };
  };
  /** Its place on the screen while the plate hangs still. */
  const resting = (q: { x: number; y: number }) => {
    const p = onScreen(plate.at, q);
    return { x: plate.x + p.x * plate.r, y: plate.y + p.y * plate.r };
  };
  const wave = (q: { x: number; y: number }, much: number, hop: number, back = 3.4) => {
    const w = waves[turn++ % MOST_WAVES];
    Object.assign(w, { ...q, age: 0, much });
    const mine = turn;
    const still = () => waves[(mine - 1) % MOST_WAVES] === w && turn < mine + MOST_WAVES;
    time.over(1.25, (t) => still() && Object.assign(w, { age: 1.25 * t, much: t >= 1 ? 0 : much * (1 - t) ** 1.5 }));
    w.hop = hop;
    if (hop > 0) time.over(1.6, (t) => still() && (w.hop = hop * (1 - t) ** 2), back);
  };
  /** Drops spring up: in front of the bronze most are dark lenses, some catch the lamp. */
  const jump = (x: number, y: number, n: number, wide: number, speed: number) => {
    for (const [share, color] of [[0.62, [0.4, 0.26, 0.12]], [0.38, [1, 0.95, 0.82]]] as const)
      bits.throw({ kind: "drop", n: Math.max(1, Math.round(n * share)), x, y, wide, size: [1.2 * k, 4.6 * k], speed, angle: -Math.PI / 2, spread: 1.1, color });
  };
  const ringing = (seconds: number, much: number) => time.over(seconds, (t) => (sizzle = Math.max(roll, much * (1 - t) ** 2)));

  const strike = (x: number, y: number, hard: number) => {
    const q = under(x, y, 0.3);
    const p = resting(q);
    swing.hit(q.x * hard * free, q.y * hard * free);
    return { q, p };
  };
  /** One drop from high above that lands on the plate there; `then` runs when it does. */
  const drip = (p: { x: number; y: number }, r: number, color: readonly [number, number, number], then: () => void) => {
    const from = Math.min(-12, p.y - 260);
    const falls = Math.sqrt((2 * (p.y - from)) / 1400);
    bits.list.push({ kind: "drop", x: p.x, y: from, vx: 0, vy: 0, r, turn: Math.PI / 2, spin: 0, color, age: 0, life: falls + 0.8, lies: false, seed: 1 });
    const it = bits.list[bits.list.length - 1];
    time.after(falls, () => {
      it.age = it.life;
      then();
    });
  };

  const drumRoll = (x: number, y: number) => {
    const at = 1.75;
    time.over(at, (t) => ([roll, glow] = t >= 1 ? [0, 0] : [0.12 + 0.6 * t * t, t * t]));
    time.over(0.5, (t) => (dry = t), 0.5);
    for (let i = 0, t = 0; t < at - 0.05; i++) {
      const u = t / at;
      time.after(t, () => {
        const a = (i % 2 ? 1 : -1) * between(rng, 0.25, 0.75);
        const { q, p } = strike(plate.x + a * plate.r, y + between(rng, -0.1, 0.1) * plate.r, 0.035 + 0.035 * u);
        if (i % 2 === 0) wave(q, 0.5 + 0.4 * u, 0);
        jump(p.x, p.y, 6 + Math.round(5 * u), 90 * k, (380 + 330 * u) * Math.sqrt(k));
      });
      t += 0.13 - 0.075 * u;
    }
    // Choked in full swing: no sound, no light, the drops hang where they are.
    time.after(at, () => {
      swing.choke();
      waves.forEach((w) => (w.much = 0));
      [sizzle, roll, glow, frozen] = [0, 0, 0, true];
    });
    const q = under(clamp(x, s.ink.left + s.ink.width * 0.3, s.ink.left + s.ink.width * 0.7), s.phone ? s.ink.top - 8 : s.ink.top - 22 * k);
    const p = resting(q);
    time.after(at, () => Object.assign(hush, { x: q.x, y: q.y, far: 0 }));
    time.over(0.09, (t) => (hush.much = t), at);
    time.after(at + 0.28, () =>
      drip(p, 5.4 * k, [0.62, 0.02, 0.03], () => {
        frozen = false;
        swing.hit(q.x * 0.05, q.y * 0.05);
        wave(q, 0.55, 0);
        Object.assign(red, { ...p, r: 4 * k, much: 1 });
        time.over(0.1, (t) => (red.r = (4 + 5.5 * t) * k));
        bits.throw({ kind: "drop", n: 7, x: p.x, y: p.y, wide: 3, size: [0.8 * k, 1.9 * k], speed: 170 * k, angle: -Math.PI / 2, spread: 1.4, color: [0.62, 0.02, 0.03] });
        time.over(1.1, (t) => (hush.far = 2.3 * t * (0.35 + 0.65 * t)));
        time.after(1.12, () => Object.assign(hush, { much: 0, far: 0 }));
        time.over(1.8, (t) => (red.much = 1 - t), 5);
        time.over(2.2, (t) => (dry = 1 - t), 1.6);
      }),
    );
  };

  return {
    stroke: ({ from, to, speed }) => {
      const [a, b] = [resting(under(from.x, from.y)), resting(under(to.x, to.y))];
      const fast = Math.min(1, speed / 1800);
      field.stroke(a.x, a.y, b.x, b.y, (13 + 13 * fast) * k, 9);
      const q = under(to.x, to.y);
      swing.hold(q.x * 0.15 * free, q.y * 0.15 * free);
      sizzle = Math.max(sizzle, 0.16 * fast);
      time.over(0.5, (t) => (sizzle = Math.max(roll, 0.16 * fast * (1 - t))));
      if (fast > 0.5 && rng() < 0.3) jump(b.x, b.y, 2, 16 * k, 260 * Math.sqrt(k));
    },
    click: (go, x, y) => {
      if (go === 1) {
        const { q, p } = strike(x, y, 0.1);
        wave(q, 1, 1);
        jump(p.x, p.y, 16, 80 * k, 520 * Math.sqrt(k));
        ringing(1.6, 0.3);
      } else if (go === 2) {
        // A crash: right through it, it swings far out and every drop flies.
        const { q, p } = strike(x, y, 0.24);
        wave(q, 1.5, 1);
        time.after(0.1, () => wave({ x: q.x * 0.6, y: q.y * 0.6 }, 0.9, 0));
        time.over(0.12, (t) => (dry = Math.max(dry, t)));
        time.over(2.4, (t) => (dry = 1 - t), 3.4);
        ringing(2.8, 0.85);
        for (let i = 0; i < 4; i++) time.after(i * 0.05, () => jump(p.x + between(rng, -0.4, 0.4) * plate.r, p.y + between(rng, -0.16, 0.16) * plate.r, 16, 120 * k, (640 - i * 60) * Math.sqrt(k)));
      } else drumRoll(x, y);
    },
    alone: (n) => {
      // A drop of sweat falls on it.
      const x = s.ink.left + s.ink.width * (n === 1 ? 0.74 : between(rng, 0.15, 0.85));
      const q = under(x, s.phone ? s.ink.top - 4 : s.ink.top - 18 * k);
      const p = resting(q);
      drip(p, 4.6 * k, [0.92, 0.95, 1], () => {
        swing.hit((q.x * 0.05 + 0.02) * free, 0.055 * free);
        wave(q, 0.8, 0.5, 1.5);
        jump(p.x, p.y, 7, 5 * k, 260 * Math.sqrt(k));
        ringing(1.1, 0.12);
      });
    },
    step: (dt) => {
      if (frozen)
        for (const b of bits.list) {
          // Held in the air: takes away what the fall adds in this step. The one drop that falls is `seed` 1.
          if (b.seed === 1) continue;
          b.vx *= 0.0001;
          b.vy = -1400 * dt * Math.exp(dt * 0.3);
          b.age -= dt;
        }
      return swing.step(dt) || frozen;
    },
    values: () => {
      const b = leaning(plate.at, swing.x, swing.y);
      const c = s.ink.top + s.ink.height;
      return {
        uK: k, uPlate: [plate.x, plate.y, plate.r], uU: b.u, uV: b.v, uN: b.n, uU0: plate.at.u, uV0: plate.at.v, uN0: plate.at.n,
        uLamp: lamps.flatMap((h) => [dot(h, b.u), dot(h, b.v), dot(h, b.n)]),
        uPool: [s.ink.left + s.ink.width * 0.52, s.ink.top + s.ink.height * 0.42, s.ink.width * 0.78, s.phone ? s.ink.height * 1.5 : s.ink.height * 1.35],
        uCalm: [c + 60 * k, c - 4 * k, 1], uSizzle: sizzle, uGlow: glow, uDry: dry, uRed: [red.x, red.y, red.r, red.much], uHush: [hush.much, hush.x, hush.y, hush.far],
        uWave: waves.flatMap((w) => [w.x, w.y, w.age, w.much]), uHop: waves.map((w) => w.hop),
      };
    },
  };
}

export const BRASS_CYMBAL: SurfaceSpec = {
  id: "brass-cymbal", picture: "bF8eIIIJJoMZf2mFibAejqEGQcX",
  people: [[0.52, 0.12], [0.55, 0.09], [0.6, 0.12], [0.6, 0.2], [0.66, 0.27], [0.66, 0.5], [0.5, 0.5], [0.42, 0.44], [0.44, 0.36], [0.5, 0.26]],
  material: MATERIAL,
  uniforms: {
    uK: "float", uPlate: "vec3", uU: "vec3", uV: "vec3", uN: "vec3", uU0: "vec3", uV0: "vec3", uN0: "vec3", uLamp: "vec3[3]", uPool: "vec4", uCalm: "vec3",
    uSizzle: "float", uGlow: "float", uDry: "float", uRed: "vec4", uHush: "vec4", uWave: `vec4[${MOST_WAVES}]`, uHop: `float[${MOST_WAVES}]`,
  },
  letters: "mine", heal: 8, rim: 0, alone: [0.6, 9, 22],
  area: (s) => {
    const p = stand(s.width, s.ink, s.phone);
    return s.phone ? { left: 0, top: 0, width: s.width, height: s.height } : { left: 0, top: 0, width: Math.min(s.width, p.x + p.r + 0.2 * s.ink.width), height: s.height };
  },
  play,
};
