/** Dead Man's Chest: something beats in there. */
import { clamp } from "../kit/geometry";
import type { SurfaceSpec } from "../kit/surface";
import { AJAR, BEAT, Lid, placeChest, WIDEST } from "./chest";
import { CHEST_MATERIAL } from "./chest.glsl";
import type { Pointer } from "./pointer";

const smooth = (k: number) => k * k * (3 - 2 * k);
const WATER = [0.42, 0.62, 0.52] as const;
const SAND = [0.4, 0.36, 0.26] as const;
const DUST = [0.2, 0.33, 0.25] as const;

export const seaChest = (pointer: Pointer): SurfaceSpec => ({
  id: "sea-chest",
  picture: "1iK6hb8gGkcY8zJhoNUyWDOXCho",
  letters: "mine",
  heal: 4,
  rim: 0,
  alone: [0.7, 22, 33],
  follow: true,
  // Pistol, the three, Elizabeth's sleeve.
  people: [
    [0.485, 0.135], [0.5, 0.15], [0.52, 0.2], [0.56, 0.155], [0.64, 0.15], [0.655, 0.08], [0.7, 0.02], [0.76, 0.03], [0.8, 0.1], [0.8, 0.24], [0.88, 0.24],
    [0.955, 0.36], [1, 0.5], [1, 0.9], [0.83, 0.9], [0.8, 0.8], [0.62, 0.83], [0.53, 0.82], [0.46, 0.68], [0.395, 0.6], [0.4, 0.5], [0.43, 0.46],
  ],
  material: CHEST_MATERIAL,
  uniforms: { uChest: "vec3", uLid: "float", uLock: "vec2", uJolt: "float", uGlow: "float", uMist: "vec2", uWave: "vec4[2]" },
  play: ({ scene: s, field, bits, time, rng, now }) => {
    const c = placeChest(s);
    const lid = new Lid();
    const waves = [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    let glow = 0.62;
    let jump = 0;
    let fall = 0;
    let swing = 0;
    let swingTo = 0;
    let mist = 0;
    let far = 0;
    let own = false;
    let stirred = -9;
    let heard = -9;
    let nextBeat = Infinity;
    let grip: { y: number; angle: number } | null = null;
    const far0 = Math.hypot(s.width, s.height);
    const rim = { x: c.x - c.unit * 0.1, y: c.y - c.unit * 0.98 };
    const over = (x: number, y: number) => Math.abs(x - c.x) < c.unit * 1.25 && y < c.y + c.unit * 0.35 && y > c.y - c.unit * (1.65 + lid.angle);

    /** A ring that runs out from x, y through wall, title and picture. */
    const wave = (x: number, y: number, px: number, seconds = 1.1, turn = 0) => {
      const w = waves[turn % 2];
      time.over(seconds, (k) => w.splice(0, 4, x, y, 20 + far0 * 0.9 * k * (1.25 - 0.25 * k), px * (1 - k) * Math.min(1, k * 14)));
    };
    const shake = (much: number) => {
      const wide = c.unit * 0.9;
      bits.throw({ kind: "drop", n: Math.round(5 * much), x: rim.x, y: rim.y - c.unit * 0.12, wide: wide * 0.8, size: [0.8, 2.1], speed: 130 + 60 * much, angle: -Math.PI / 2, spread: 0.9, color: WATER });
      bits.throw({ kind: "crumb", n: Math.round(5 * much), x: rim.x + c.unit * 0.1, y: rim.y, wide, size: [0.7, 1.9], speed: 110 + 50 * much, angle: -Math.PI / 2, spread: 1.1, color: SAND, life: 1.6 });
    };
    const dust = (much: number) => {
      for (const side of [-1, 1]) bits.throw({ kind: "puff", n: Math.round(7 * much), x: c.x + side * c.unit * 0.7, y: c.y - c.unit * 0.02, wide: c.unit * 0.4, size: [6, 30], speed: 46 * much, angle: side < 0 ? Math.PI * 1.04 : -0.12, spread: 0.5, color: DUST, life: 1.9 });
    };
    const blow = (much: number) => {
      lid.blow(1.25 * much);
      fall = -c.unit * 0.34 * much;
      swing += (rng() < 0.5 ? -1 : 1) * 2.6 * much;
      glow = Math.max(glow, 0.62 + 0.62 * much);
      shake(much);
    };
    const beat = (much: number, after = 0, ring = 0) => {
      for (const [at, part] of BEAT) time.after(after + at, () => {
        blow(much * part);
        if (ring) wave(c.x, c.y - c.unit * 0.8, ring * part, 1.2, at ? 1 : 0);
      });
    };

    /** It opens by itself, holds its breath, beats through the whole page, and slams. */
    const openUp = () => {
      own = true;
      grip = null;
      nextBeat = Infinity;
      time.over(1.7, (k) => {
        lid.held = AJAR + (0.86 - AJAR) * smooth(k) + 0.018 * Math.sin(k * 70) * k * (1 - k) * 4;
        glow = 0.62 + 0.75 * smooth(k);
      });
      time.over(3.2, (k) => {
        mist = smooth(Math.min(1, k * 1.7));
        far = far0 * (0.1 + 1.05 * k ** 0.8);
      }, 0.5);
      for (const at of [2.3, 3.4]) {
        for (const [later, part] of BEAT) time.after(at + later, () => {
          wave(c.x, c.y - c.unit, 13 * part, 1.05, later ? 1 : 0);
          fall = -c.unit * 0.2 * part;
          swing += 2 * part;
        });
        time.over(0.5, (k) => {
          lid.held = 0.86 + 0.13 * Math.sin(k * Math.PI);
          glow = 1.37 + 0.3 * Math.sin(k * Math.PI);
        }, at);
      }
      time.after(4.6, () => {
        lid.held = null;
        own = false;
      });
      time.over(0.35, (k) => (glow = 1.37 * (1 - k)), 4.7);
      time.over(3.4, (k) => (mist = (1 - k) ** 1.4), 4.7);
      time.over(1.6, (k) => (glow = 0.62 * smooth(k)), 6.4);
    };

    return {
      click: (go, x, y) => {
        if (own) return;
        wave(x, y, 5, 0.9);
        bits.throw({ kind: "crumb", n: 5, x, y, wide: 5, size: [0.8, 2], speed: 130, angle: -Math.PI / 2, spread: 1.4, color: SAND, life: 1 });
        if (over(x, y)) blow(0.35);
        if (go === 1) beat(1.35, 0.5, 5);
        else if (go === 2) for (let i = 0; i < 5; i++) beat(0.8 + 0.2 * i, 0.4 + 0.62 * i - 0.02 * i * i, i > 2 ? 5 : 0);
        else openUp();
      },
      stroke: ({ from, to, speed, way }) => {
        if (own) return;
        if (!grip && way < 60 && over(from.x, from.y)) grip = { y: from.y, angle: lid.angle };
        if (grip) {
          lid.held = grip.angle + (grip.y - to.y) / (c.unit * 1.05);
          return;
        }
        // Elsewhere the hand stirs the damp air and furrows the sand; what is in there notices.
        field.stroke(from.x, from.y, to.x, to.y, 24 + 20 * Math.min(1, speed / 1800), 12);
        stirred = now();
        if (stirred > heard + 1.6) {
          heard = stirred;
          beat(0.9, 0.45);
        }
      },
      alone: (turn) => {
        if (own) return;
        for (let i = 0; i < 4; i++) beat([1.1, 0.8, 1, 0.55][i] * (turn > 1 ? 0.9 : 1), i * 1.02);
      },
      step: (dt) => {
        if (grip && !pointer.down) {
          grip = null;
          lid.held = null;
        }
        const near = performance.now() - pointer.at < 2600 && over(pointer.x, pointer.y);
        // A hand on it: it beats faster.
        if (near && !own && !grip && nextBeat === Infinity) nextBeat = now() + 0.12;
        if (now() >= nextBeat) {
          if (near && !own && !grip) beat(0.7 + 0.25 * rng());
          nextBeat = near && !own ? now() + 0.62 : Infinity;
        }
        const hit = lid.step(dt);
        if (hit > 1.4) {
          const much = clamp(hit / 4, 0.4, 1.5);
          dust(much);
          shake(much * 2);
          wave(c.x, c.y - c.unit * 0.7, 9 * much, 0.9);
          swing += 5 * much;
          fall = -c.unit * 0.5 * much;
        }
        fall += c.unit * 26 * dt;
        jump += fall * dt;
        if (jump >= 0) [jump, fall] = [0, 0];
        swing += (-90 * swingTo - 5 * swing) * dt;
        swingTo += swing * dt;
        if (!own && time.next() > 0) glow += (0.62 - glow) * (1 - Math.exp(-dt * 5));
        else if (!own) glow += (0.62 - glow) * (1 - Math.exp(-dt * 3));
        const still = Math.abs(swing) + Math.abs(swingTo) < 0.004;
        if (still) swing = swingTo = 0;
        return now() - stirred < 3.2 || !lid.resting() || jump < 0 || !still || nextBeat < Infinity || Math.abs(glow - 0.62) > 0.01;
      },
      values: () => ({
        uChest: [c.x, c.y, c.unit], uLid: Math.min(lid.angle, WIDEST), uLock: [Math.cos(swingTo), Math.sin(swingTo)], uJolt: -jump / c.unit, uGlow: glow, uMist: [mist, far], uWave: waves.flat(),
      }),
    };
  },
});
