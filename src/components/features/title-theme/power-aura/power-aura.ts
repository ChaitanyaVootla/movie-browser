/** Dragon Ball Super: hold and it charges. The still's own blue fire burns round the title; the third time it turns silver and calm. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { Aura, outline, REST, STONES, TONGUES, type Place } from "./aura";
import { HOLD } from "./hold";
import { MATERIAL } from "./material";

/** How far to the right it can reach (desktop). */
const endOf = (s: SurfaceScene) => s.still.left + s.still.width * 0.32;

/**
 * Stones of three sizes: where (desktop: right of the texts, units, or below 0 a part of the margin left of them; phone: a part of
 * its width), size in units, where it hangs when he pulls (0 at the top .. 1 beside the title's foot), and over the ground at rest.
 */
const DESK = [
  [0.5, 0.22, 0.82, 0.13], [-0.1, 0.17, 0.16, 0.12], [0.13, 0.1, 0.34, 0.07], [0.33, 0.09, 0.03, 0.31], [0.76, 0.1, 0.3, 0.06], [-0.72, 0.085, 0.7, 0.3], [0.72, 0.07, 0.6, 0.36],
  [0.05, 0.045, 0.95, 0.26], [0.6, 0.045, 0.1, 0.42], [0.35, 0.05, 0.55, 0.04], [-0.75, 0.05, 0.46, 0.05], [0.24, 0.04, 0.18, 0.2], [0.8, 0.04, 0.05, 0.27], [-0.4, 0.04, 0.95, 0.36],
] as const;
const HAND = [
  [0.95, 0.2, 0.62, 0.14], [0.03, 0.16, 0.34, 0.12], [0.85, 0.1, 0.2, 0.06], [0.14, 0.1, 0.72, 0.05], [0.97, 0.09, 0.3, 0.42], [0.05, 0.08, 0.95, 0.4], [0.88, 0.07, 0.95, 0.34],
  [0.17, 0.05, 0.1, 0.22], [0.8, 0.05, 0.45, 0.2], [0.1, 0.05, 0.55, 0.3], [0.93, 0.05, 0.02, 0.55], [0.02, 0.05, 0.02, 0.55], [0.77, 0.045, 0.8, 0.05], [0.21, 0.045, 0.24, 0.04],
] as const;

function play(stage: Stage): Play {
  const { scene: s, field, bits, time, rng, toLetters } = stage;
  const unit = s.phone ? Math.max(96, s.ink.width * 0.4) : clamp(s.ink.width * 0.34, 110, 210);
  const middle = { x: s.ink.left + s.ink.width / 2, y: s.ink.top + s.ink.height / 2 };
  const right = s.texts.reduce((m, r) => Math.max(m, r.left + r.width), s.ink.left);
  const ground = s.height - (s.phone ? 40 : 84);
  // At rest they hang low over the ground, under the tagline's line; pulled up they stand beside the title, over that line.
  const top = s.phone ? s.still.top + 70 : 40;
  const places = (s.phone ? HAND : DESK).map(([x, size, high, low]): Place => ({
    x: s.phone ? s.width * x : x < 0 ? -x * s.ink.left : right + unit * x,
    low: ground - unit * low,
    high: top + (s.ink.top + s.ink.height - unit * 0.12 - top) * high,
    size: unit * size,
  }));
  // Nothing leaves the picture at rest. On a phone the fire before his coat stays under his chest.
  const roof = (x: number, wild: number) => {
    const [a, b] = [s.still.left + s.still.width * 0.16, s.still.left + s.still.width * 0.84];
    if (s.phone && x > a && x < b) return s.still.top + s.still.height * (0.69 - 0.12 * wild);
    return (s.phone ? s.still.top + s.still.height * 0.36 : 12) - 500 * wild;
  };
  const aura = new Aura(s.ink, [outline(s.ink, toLetters, unit * 0.03, -1), outline(s.ink, toLetters, unit * 0.03, 1)], ground, places, unit, rng, roof);
  const ring = { x: middle.x, y: middle.y, r: 0, much: 0 };
  let [charge, crack, hush, tall, stroked, burst] = [0, 0, 0, 0, -9, -9];
  let shake = { x: 0, y: 0 };
  const sweep = { far: 0, much: 0 };
  let [turn, swept, pull] = [0, 0, 0];
  aura.redrawn = () => {
    const wild = (Math.max(0, aura.power - 0.62) * 3.2 + pull * 2.2) * (1 - aura.form) * (s.phone ? 0.6 : 1);
    shake = wild > 0.05 ? { x: (rng() - 0.5) * 2 * wild, y: (rng() - 0.5) * 1.5 * wild } : { x: 0, y: 0 };
  };

  /** A drawn cloud of dust runs out over the ground, to him. */
  const dust = (much: number, wait = 0) => {
    const id = ++swept;
    time.over(1.5 + 0.5 * much, (t) => {
      if (id === swept) [sweep.far, sweep.much] = [unit * 0.4 + s.width * (s.phone ? 0.5 : 0.44) * (1 - (1 - t) ** 1.8), (0.55 + 0.5 * much) * Math.min(1, t * 9) * (1 - t * t * t)];
    }, wait);
    crumbs(middle.x + unit, ground - 4, 6, 260 + 200 * much);
  };
  const crumbs = (x: number, y: number, n: number, speed: number) =>
    bits.throw({ kind: "crumb", n, x, y, wide: unit * 0.4, size: [1.5, unit * 0.035], speed, angle: -Math.PI / 2, spread: 1.2, color: [0.3, 0.1, 0.12], life: 1.6 });
  aura.landed = (stone, speed) => {
    if (speed > 220) crumbs(stone.x, ground - 3, 3, 170);
  };
  const wind = (x: number, y: number, much: number) => {
    const far = Math.max(s.width * 0.62, s.height) * (0.45 + 0.75 * much);
    const id = ++turn;
    time.after(0.06, () => (aura.gust = Math.max(aura.gust, Math.min(1, 0.25 + 0.9 * much))));
    time.over(0.85 + 0.45 * much, (t) => {
      if (id !== turn) return;
      [ring.x, ring.y, ring.r, ring.much] = [x, y, unit * 0.95 + far * (1 - (1 - t) ** 1.9), Math.min(1, 0.45 + 0.7 * much) * (1 - t) ** 0.8];
    });
    for (const stone of aura.stones) {
      const [dx, dy] = [stone.x - x, stone.y - y];
      const d = Math.hypot(dx, dy) || 1;
      const v = (950 * much + 180) * Math.exp(-d / (s.width * 0.4));
      time.after((d / far) * 0.4, () => {
        stone.vx += (dx / d) * v;
        stone.vy += (dy / d) * v * 0.8;
        stone.spin += (rng() - 0.5) * 9 * much;
      });
    }
  };
  /** What was gathered goes out; then the flame finds back to rest. */
  const letGo = (x: number, y: number, much: number) => {
    burst = stage.now();
    aura.wake(4.6);
    aura.power = Math.max(aura.power, 0.55 + 0.6 * much);
    aura.toPower = 0.12;
    time.after(0.9, () => (aura.toPower = HOLD.down ? aura.toPower : REST));
    wind(x, y, much);
    dust(much, 0.08);
    const from = crack;
    time.over(1.6, (t) => (crack = Math.max(charge, from * (1 - t))));
  };

  return {
    stroke: ({ from, to, speed }) => {
      stroked = stage.now();
      const k = Math.min(1, speed / 1800);
      field.stroke(from.x, from.y, to.x, to.y, unit * (0.17 + 0.1 * k), 9 + 5 * k);
      aura.wake(2.6);
      const long = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      if (speed > 300) aura.sway = clamp(aura.sway + ((to.x - from.x) / s.ink.width) * (1 + 2 * k), -1, 1);
      aura.blow(to.x, to.y, ((to.x - from.x) / long) * (60 + 140 * k), ((to.y - from.y) / long) * (60 + 140 * k), unit * 0.6);
    },
    click: (go, x, y) => {
      const much = stage.now() - burst < 0.4 ? -1 : 0.4;
      if (go === 3) {
        // It falls in to the letters, all is dark and still; then the silver fire stands there, tall and quiet.
        aura.wake(9);
        aura.toPower = 0.02;
        time.over(0.7, (t) => (hush = t));
        time.after(0.75, () => {
          aura.toForm = 1;
          aura.toPower = 0.92;
          wind(middle.x, middle.y, 0.7);
          dust(0.7);
        });
        time.over(0.9, (t) => (hush = 1 - t), 0.75);
        time.over(1.8, (t) => (tall = t * t * (3 - 2 * t)), 0.75);
        time.after(5.6, () => ([aura.toForm, aura.toPower] = [0, REST]));
        time.over(1.6, (t) => (tall = 1 - t), 5.6);
        time.over(3, (t) => (crack = Math.max(charge, 0.9 * Math.sin(Math.PI * Math.min(1, t * 1.02)))), 0.75);
      } else if (much > 0) {
        if (go === 2) {
          // The ground gives way: everything loose is torn up, hangs, and comes down.
          aura.wake(5.5);
          aura.toPower = 1.25;
          crumbs(middle.x + (rng() - 0.5) * s.ink.width, ground - 4, 16, 620);
          crumbs(right + unit * 0.5, ground - 4, 14, 700);
          dust(0.35);
          wind(x, y, 0.35);
          time.over(0.35, (t) => (crack = Math.max(crack, t)));
          time.over(1.9, (t) => (crack = Math.max(charge, 1 - t)), 1.3);
          time.after(1.5, () => (aura.toPower = 0.08));
          time.after(2.5, () => (aura.toPower = REST));
        } else letGo(x, y, 0.45);
      }
    },
    // It flares up once and settles.
    alone: () => {
      aura.wake(4.2);
      aura.toPower = 0.8;
      time.over(1.2, (t) => (crack = Math.max(charge, 0.7 * Math.sin(Math.PI * t))), 0.2);
      time.after(1.1, () => (aura.toPower = REST));
      time.after(0.15, () => wind(middle.x, middle.y, 0.12));
    },
    step: (dt) => {
      const held = HOLD.down && performance.now() - HOLD.since > 170 && stage.now() - stroked > 0.3;
      if (held) {
        if (charge === 0) {
          time.clear();
          ring.much = sweep.much = 0;
        }
        charge = Math.min(1, charge + dt / 1.3);
        pull = charge;
        crack = Math.max(crack - dt, charge);
        aura.toForm = 0;
        aura.toPower = 0.55 + 0.95 * charge;
        aura.wake(2.5);
        hush = tall = 0;
        if (rng() < dt * 9 * charge) crumbs(middle.x + (rng() - 0.5) * s.width * 0.5, ground - 2, 2, 160 + 260 * charge);
      } else if (charge > 0) {
        letGo(middle.x, middle.y, charge);
        charge = pull = 0;
      }
      return aura.step(dt) || held;
    },
    values: () => {
      const f = aura.drawn;
      return {
        uTongue: f.at, uHow: f.how, uUnit: unit, uFlow: aura.drawn.flow, uDust: [sweep.far, sweep.much], uPower: aura.power, uCrack: crack, uForm: [aura.form, hush], uTall: tall, uEnd: s.phone ? 1e5 : endOf(s), 
        uGround: [ground, s.height - ground], uRing: [ring.x, ring.y, ring.r, ring.much], uShake: [shake.x, shake.y],
        uStone: aura.stones.flatMap((m) => [m.x, m.y, m.size, 0]), uTurn: aura.stones.flatMap((m) => [m.seed, m.turn]),
      };
    },
  };
}

export const POWER_AURA: SurfaceSpec = {
  id: "power-aura", picture: "8B3kEKWNWryyCdvTB95boNj4BZD",
  people: [
    [0.175, 1], [0.163, 0.82], [0.2, 0.7], [0.215, 0.6], [0.3, 0.54], [0.36, 0.5], [0.41, 0.5], [0.4, 0.38], [0.342, 0.35], [0.36, 0.2], [0.325, 0], [0.68, 0], [0.71, 0.2], [0.65, 0.36],
    [0.6, 0.4], [0.59, 0.5], [0.65, 0.51], [0.75, 0.54], [0.825, 0.64], [0.86, 0.82], [0.85, 1],
  ],
  material: MATERIAL,
  uniforms: {
    uTongue: `vec4[${TONGUES}]`, uHow: `vec4[${TONGUES}]`, uUnit: "float", uFlow: "float", uPower: "float", uCrack: "float", uForm: "vec2", uTall: "float",
    uGround: "vec2", uDust: "vec2", uEnd: "float", uRing: "vec4", uShake: "vec2", uStone: `vec4[${STONES}]`, uTurn: `vec2[${STONES}]`,
  },
  letters: "mine", follow: true, heal: 2.6, rim: 0, alone: [0.4, 21, 32],
  area: (s) => ({ left: 0, top: 0, width: s.phone ? s.width : endOf(s), height: s.height }),
  play,
};
