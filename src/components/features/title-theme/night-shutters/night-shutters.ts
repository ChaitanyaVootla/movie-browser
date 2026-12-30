/** I Am Legend: every evening before the sun goes down he closes the steel shutters. What the hand, the blows and the night do. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { SHUTTER_MATERIAL } from "./shutter.glsl";
import { deepAt, type Dent, Weight, windowOf } from "./steel";

const DUST = [0.7, 0.56, 0.38] as const;
const RUST = [0.42, 0.22, 0.12] as const;
const DOWN = Math.PI / 2;
const DENTS = 8;

function play({ scene: s, field, bits, time, rng, now }: Stage): Play {
  const w = windowOf(s);
  const { k } = w;
  /** On a phone the title is small: so are the blows. */
  const fist = s.phone ? 0.56 : 1;
  const shutter = new Weight((s.phone ? 9 : 64) * k, 1900 * k);
  const bar = new Weight(26 * k, 1500 * k);
  const dents: Dent[] = Array.from({ length: DENTS }, () => ({ x: 0, y: 0, r: 50, deep: 0, born: 1e9, until: 1e9 }));
  const shake = { x: 0, y: 0, much: 0 };
  const chain = { a: 0, va: 0, b: 0, vb: 0, run: 0 };
  /** The cracks spring open where it hits. */
  const gape = { x: 0, much: 0 };
  /** Where the street runs to, seen from here. */
  const away = { x: Math.max(w.corner + 220 * k, s.people.reduce((sum, p) => sum + p.x, 0) / Math.max(1, s.people.length)), y: s.still.top + 0.42 * s.still.height };
  const blob = { x: 0, y: 0, r: 90 * k, much: 0 };
  const sky = { day: 1, gold: 1, sink: -1, one: 0, two: 0, fog: 0 };
  let [turn, flick, drift, air, lastPull, night, tilt] = [0, 1, 0, 0, -9, 0, 0];
  bits.floor = () => Infinity;
  const old = [
    [0.1, 0.03, 21, 6], [0.96, 0.03, 24, 8], [0.61, 1.72, 34, 8], [0.93, 2.02, 30, 8], [0.2, 0.93, 15, 4],
  ].flatMap(([u, v, r, d]) => [s.ink.left + s.ink.width * u, s.ink.top + s.ink.height * v, r * k, d * k]);
  const [x0, x1] = [w.left + 24 * k, w.right - 24 * k];
  const lowest = s.height * 0.86;

  const dust = (x: number, y: number, n: number, wide: number, much = 1) => {
    for (const late of [0, 0.1]) time.after(late, () => bits.throw({ kind: "puff", n: Math.ceil(n / 2), x, y, wide: wide * (0.6 + 4 * late), size: [17 * k, 62 * k * much], speed: 70 * k * much, angle: DOWN, spread: 2.6, color: sky.day > 0.4 ? DUST : [0.34, 0.42, 0.5], life: 1.4 }));
  };
  const flakes = (x: number, y: number, n: number, wide: number, speed = 170) =>
    bits.throw({ kind: "crumb", n, x, y, wide, size: [0.8 * k, 2.7 * k], speed: speed * k, angle: DOWN, spread: 1.9, color: sky.day > 0.4 ? RUST : [0.16, 0.17, 0.2], life: 1.4 });
  /** Dust that trickles out of a seam, spread over its length. */
  const seam = (y: number, much: number) => {
    for (let i = 0; i < 6; i++) time.after(rng() * 0.16, () => dust(x0 + (x1 - x0) * ((i + rng()) / 6), y, 3, 26 * k, 0.65 * much));
    for (let i = 0; i < 4; i++) time.after(rng() * 0.25, () => flakes(x0 + (x1 - x0) * rng(), y, 4, 16 * k, 60));
  };
  const rattle = (much: number) => {
    shake.much = Math.min(1.6, shake.much + much);
    chain.va += (rng() < 0.5 ? -1 : 1) * 60 * much * k;
    chain.vb += 26 * much;
  };
  /** Something hits the steel from outside. */
  const blow = (atX: number, atY: number, power: number, rests = 7) => {
    const x = clamp(atX, x0, x1);
    const y = clamp(atY, s.phone ? w.top + 20 * k : w.top + 14 * k, lowest);
    const same = dents.find((d) => deepAt(d, now()) > 4 && Math.hypot(d.x - x, d.y - y) < d.r * 0.5);
    const d = same ?? dents[turn++ % DENTS];
    Object.assign(d, { x, y, r: between(rng, 36, 44) * k * fist * (0.75 + 0.28 * power), deep: Math.min((same ? deepAt(d, now()) : 0) + between(rng, 26, 31) * k * fist * power, 46 * k * fist), born: now() - (same ? 0.03 : 0), until: now() + rests });
    rattle(0.55 * power);
    bar.kick(170 * k * power * (0.6 + 0.5 * rng()));
    tilt = (rng() - 0.5) * 0.03 * power;
    // It stands in the light for a moment.
    const was = flick;
    time.over(0.42, (t) => {
      flick = t < 1 ? Math.min(was, 1 - 0.6 * Math.min(1, power) * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.14)) ** 2) : 1;
      if (!night) Object.assign(blob, { x, y, r: 85 * k, much: 0.9 * (1 - t) });
    });
    time.over(0.7, (t) => Object.assign(gape, { x, much: t < 1 ? 11 * k * power * Math.exp(-t * 3.4) * Math.abs(Math.cos(t * 13)) : 0 }));
    dust(x, y, Math.round(14 + 9 * power), 30 * k, 1.15);
    flakes(x, y, Math.round(10 + 9 * power), 18 * k);
    if (power > 0.8) time.after(0.07, () => seam(s.phone ? w.below : w.above, 0.8));
  };
  const lamps = (which: "one" | "two") => time.over(0.07, (t) => (sky[which] = t));

  const fallsAsleep = () => {
    night = 1;
    // The sun goes down in the letters.
    time.over(1.7, (t) => {
      sky.sink = -0.55 + 1.95 * t;
      sky.gold = 1 - Math.min(1, t * 1.7);
      sky.day = 1 - clamp((t - 0.45) / 0.55, 0, 1);
    });
    const breathe = (delay: number, long: number, most: number) => time.over(long, (t) => (sky.fog = most * Math.sin(Math.PI * t) ** 1.3), delay);
    breathe(1.5, 1.0, 0.85);
    breathe(3.1, 1.5, 1);
    const [W, H] = [s.ink.width, s.ink.height];
    const at = (u: number, v: number): [number, number] => [s.ink.left + W * u, s.ink.top + H * v];
    const hits: [number, number, number, number][] = [
      [2.35, 0.03, 0.45, 1], [2.85, 0.97, -0.12, 1], [3.2, 0.45, 1.75, 1.15], [3.5, 0.3, -0.2, 1], [3.75, 0.76, 1.5, 1.1], [3.98, 0.12, 1.45, 1.1], [4.18, 0.62, 0.35, 1.35],
    ];
    for (const [t, u, v, power] of hits) time.after(t, () => blow(...at(u, v), power, 11.2 - t + rng() * 0.7));
    // They try to lift it.
    time.after(3.62, () => shutter.kick(330 * k));
    time.after(4.08, () => shutter.kick(400 * k));
    // White lamps, one bank after the other: everything stops.
    time.after(4.75, () => lamps("one"));
    time.after(5.3, () => lamps("two"));
    // Silence. Then it is morning.
    time.over(2.2, (t) => {
      const e = t * t * (3 - 2 * t);
      Object.assign(sky, { one: 1 - e, two: 1 - e, day: e, gold: clamp(e * 1.5 - 0.5, 0, 1), sink: 0.9 - 2 * e });
      if (t === 1) Object.assign(sky, { day: 1, gold: 1, sink: -1, fog: 0 });
    }, 7.1);
    time.after(9.4, () => (night = 0));
  };

  return {
    stroke: ({ from, to, speed }) => {
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      field.stroke(from.x, from.y, to.x, to.y, 17 * k, 7);
      if (to.x > w.end + 30 * k) return;
      if (!s.phone) {
        if (now() - lastPull > 0.22) shutter.hold = shutter.y;
        lastPull = now();
        const before = shutter.hold ?? 0;
        shutter.hold = clamp(before - dy * 0.62, 0, 64 * k);
      }
      shake.much = Math.min(1.1, shake.much + Math.abs(dx) * 0.0022 + Math.abs(dy) * 0.0012);
      chain.va += clamp(dx, -40, 40) * 1.7;
      if (rng() < 0.12 + 0.3 * clamp(speed / 1800, 0, 1)) flakes(to.x, to.y, 2, 8 * k, 80);
    },
    click: (go, x, y) => {
      if (go === 1) blow(x, y, 1);
      else if (go === 2) {
        blow(x, y, 1.3);
        // The next one comes from below: it lifts the whole shutter.
        time.after(0.42, () => {
          blow(x > s.ink.left + s.ink.width / 2 ? s.ink.left + s.ink.width * 0.2 : s.ink.left + s.ink.width * 0.82, w.below - 6 * k, 1.1);
          shutter.kick(420 * k);
        });
      } else {
        blow(x, y, 0.8, 9.5);
        fallsAsleep();
      }
    },
    // Something walks past outside; it feels the steel, once.
    alone: () => {
      time.over(3, (t) => Object.assign(blob, { x: s.ink.left - 70 * k + (s.ink.width + 140 * k) * t, y: s.ink.top + s.ink.height * 0.62, r: 74 * k, much: Math.min(1, t * 6, (1 - t) * 6) }));
      time.after(1.55, () => {
        rattle(0.42);
        bar.kick(95 * k);
        seam(s.phone ? w.below : w.above, 0.7);
      });
    },
    step: (dt) => {
      if (shutter.hold !== null && now() - lastPull > 0.16) shutter.hold = null;
      const was = shutter.y;
      const hit = shutter.step(dt);
      chain.run -= (shutter.y - was) * 1.5;
      if (hit > 130 * k) {
        const much = clamp(hit / (480 * k), 0.2, 1);
        rattle(0.9 * much);
        bar.kick(150 * k * much);
        seam(w.below, much);
      }
      if (bar.step(dt) > 60 * k) shake.much = Math.max(shake.much, 0.12);
      shake.much *= Math.exp(-dt * 6.5);
      if (shake.much < 0.02) shake.much = 0;
      const t = now();
      Object.assign(shake, { x: 3.4 * k * shake.much * Math.sin(t * 71), y: 4.2 * k * shake.much * Math.sin(t * 93 + 1) });
      chain.va += (-chain.a * 26 - chain.va * 1.5) * dt;
      chain.a += chain.va * dt;
      chain.vb += (-chain.b * 210 - chain.vb * 3.2) * dt;
      chain.b += chain.vb * dt;
      const swings = Math.abs(chain.a) + Math.abs(chain.va) * 0.2 > 0.25 || Math.abs(chain.b) + Math.abs(chain.vb) * 0.07 > 0.06;
      if (!swings) Object.assign(chain, { a: 0, va: 0, b: 0, vb: 0 });
      const bent = dents.some((d) => t > d.born && t < d.until + 2.7);
      const moves = !shutter.still || !bar.still || shake.much > 0 || swings;
      const busy = moves || night > 0 || blob.much > 0 || dents.some((d) => (t >= d.born && t < d.born + 0.7) || (t > d.until && t < d.until + 2.7));
      air += ((busy ? 1 : 0) - air) * (1 - Math.exp(-dt * 2));
      drift += air * dt;
      // While a dent waits to go out nothing moves, but the clock has to go on.
      return busy || bent || air > 0.03;
    },
    values: () => ({
      uK: k, uWin: [w.left, w.top, w.right, w.end], uCorner: [w.corner, s.height * 0.87, away.x, away.y], uGape: [gape.x, gape.much], uJoint: [w.above, w.below], uGap: s.phone ? 1.7 : 2,
      uLift: shutter.y, uShake: [shake.x, shake.y], uBar: [w.bar, bar.y, bar.y > 0 ? tilt : 0],
      uDent: dents.flatMap((d) => [d.x, d.y, d.r, deepAt(d, now())]), uOld: old,
      uChain: w.chain ? [w.chain.x, w.chain.top, w.chain.end] : [-9999, 0, 0], uSway: [chain.a, chain.b, chain.run],
      uDay: [sky.day, sky.gold], uSink: sky.sink, uLamps: [sky.one, sky.two], uFlick: flick, uFog: sky.fog, uDrift: drift,
      uBlob: [blob.x, blob.y, blob.r, blob.much],
    }),
  };
}

export const NIGHT_SHUTTERS: SurfaceSpec = {
  id: "night-shutters",
  picture: "qg0OLFasb1kNrAhKjqh4zTW37pS",
  // He and the dog, one outline.
  people: [[0.415, 0.6], [0.415, 0.4], [0.43, 0.24], [0.475, 0.18], [0.475, 0.1], [0.515, 0.1], [0.515, 0.18], [0.555, 0.24], [0.56, 0.45], [0.6, 0.48], [0.635, 0.56], [0.625, 0.75], [0.56, 0.74], [0.52, 0.77], [0.465, 0.77], [0.45, 0.6]],
  material: SHUTTER_MATERIAL,
  uniforms: {
    uK: "float", uWin: "vec4", uCorner: "vec4", uGape: "vec2", uJoint: "vec2", uGap: "float", uLift: "float", uShake: "vec2", uBar: "vec3", uDent: `vec4[${DENTS}]`, uOld: "vec4[5]",
    uChain: "vec3", uSway: "vec3", uDay: "vec2", uSink: "float", uLamps: "vec2", uFlick: "float", uFog: "float", uDrift: "float", uBlob: "vec4",
  },
  letters: "mine",
  heal: 7,
  rim: 0.12,
  alone: [0.6, 22, 32],
  play,
};
