/** Westworld: the roll of a player piano before the low sun. The hand pulls it and punches notes into it; the title always comes round again. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { MATERIAL, MOST_HOLES } from "./material";
import { Roll } from "./run";

/** The first horse's nose, a share of the still's width. */
export const HORSE = 0.147;
/** Her skirt. */
export const RIDER = 0.262;
const PAPER = [0.9, 0.72, 0.5] as const;

interface Hole {
  col: number;
  y: number;
  half: number;
  born: number;
  life: number;
}

/** How the sheet lies: its right edge, where it begins, the rod, one length of the loop. */
function sheetOf(s: Stage["scene"]) {
  const { ink, phone } = s;
  const step = phone ? 15 : 22;
  const under = Math.min(s.height, ...s.texts.filter((r) => r.top > ink.top + ink.height * 0.8).map((r) => r.top));
  const foot = ink.top + ink.height;
  const rod = phone ? ink.top - 15 : foot + clamp((under - foot) / 2, 9, 17);
  const right = phone ? s.width + 40 : Math.min(ink.left + ink.width + 58, s.width - 40);
  // The next title waits just out of sight.
  const loop = phone ? 90 : ink.top + ink.height * 1.5 + 12;
  const bars = 6 * Math.max(1, Math.round(loop / step / 6));
  return { right, rod, top: phone ? rod : -9, step: loop / bars, bars, loop };
}

function play({ scene: s, time, rng, bits, field, now }: Stage): Play {
  const { ink, phone, still } = s;
  const sheet = sheetOf(s);
  const pitch = phone ? 6 : 8;
  const roll = new Roll(sheet.loop);
  const middle = ink.top + ink.height / 2;
  let holes: Hole[] = [];
  let lastCol = NaN;
  let strokeAt = -9;
  const beat = { x: 0, y: 0, at: -9 };
  /** Seconds since the third go began, -1 = not running. */
  let act = -1;
  const bottom = s.height + 30;

  const along = (y: number) => (((y - roll.at) % sheet.loop) + sheet.loop) % sheet.loop;
  const onTitle = (x: number, y: number) => {
    const d = Math.abs(((along(y) - middle + sheet.loop * 1.5) % sheet.loop) - sheet.loop / 2);
    return d < ink.height / 2 + 14 && x > ink.left - 8 && x < ink.left + ink.width + 8;
  };
  const punch = (x: number, y: number, half: number, chads: number) => {
    if (x > sheet.right - 12 || y < sheet.top) return;
    holes.push({ col: Math.floor(x / pitch), y: along(y), half, born: now(), life: onTitle(x, y) ? 0.9 : 13 });
    if (holes.length > MOST_HOLES) holes.splice(0, holes.length - MOST_HOLES);
    if (chads) bits.throw({ kind: "crumb", n: chads, x, y, wide: 4, size: [1.1, 2.4], speed: 90, angle: Math.PI * 0.4, spread: 1.2, color: PAPER, life: 1.5 });
  };
  const strike = (x: number, y: number) => {
    Object.assign(beat, { x, y, at: now() });
    time.over(0.7, () => undefined);
  };

  return {
    stroke: ({ from, to, speed }) => {
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const upright = Math.abs(dy) / (Math.abs(dx) + Math.abs(dy) + 1e-3);
      if (!phone) roll.pull(dy * clamp((upright - 0.64) * 5, 0, 1), now());
      field.stroke(from.x, from.y, to.x, to.y, 13, 7);
      if (now() - strokeAt > 0.15) lastCol = NaN;
      strokeAt = now();
      // One new note for every second key the hand runs over.
      const col = Math.floor(to.x / pitch);
      if (Number.isNaN(lastCol)) lastCol = col - 2 * Math.sign(dx || 1);
      const way = Math.sign(col - lastCol);
      for (; Math.abs(col - lastCol) >= 2; ) {
        lastCol += 2 * way;
        const t = clamp(dx ? ((lastCol + 0.5) * pitch - from.x) / dx : 1, 0, 1);
        punch((lastCol + 0.5) * pitch, from.y + dy * t, 3 + 9 * Math.min(1, speed / 2200) * (0.4 + rng()), rng() < 0.4 ? 1 : 0);
      }
    },
    click: (go, x, y) => {
      const px = clamp(x, pitch * 9, sheet.right - pitch * 10);
      if (go === 3 && act < 0) {
        act = 0;
        return;
      }
      strike(px, y);
      if (go === 2) {
        // It is turned back: the same evening once more, without what the hand has written.
        roll.turn(-1, 1.7);
        for (const h of holes) h.life = Math.min(h.life, now() - h.born + 0.5 + rng());
      } else {
        const chord = [-9, -5, -2, 2, 5, 9];
        chord.forEach((c, i) => time.after(i * 0.035, () => punch(px + c * pitch, y + (rng() - 0.5) * 26, 7 + 13 * rng(), 3)));
      }
    },
    alone: () => {
      if (act < 0 && now() - strokeAt > 1) roll.turn(1, 3);
    },
    step: (dt) => {
      if (act >= 0) {
        act += dt;
        roll.wild(act < 1.75 ? Math.min(1, act / 1.1) : 0, dt);
        if (act > 1.6 && holes.length) holes = [];
        if (act > 4.6) act = -1;
      }
      holes = holes.filter((h) => now() - h.born < h.life);
      const rolls = roll.step(dt, now());
      return rolls || act >= 0 || holes.some((h) => now() - h.born < 0.3 || h.life - (now() - h.born) < 0.9);
    },
    values: () => {
      const ease = (a: number, b: number) => clamp((act - a) / (b - a), 0, 1);
      const [gone, back] = [ease(1.6, 2.05), ease(2.95, 3.9)];
      const away = act < 0 ? 0 : act < 2.9 ? gone * gone : 1 - (1 - (1 - back) ** 3);
      const from = sheet.top - 40;
      const flat = new Array<number>(MOST_HOLES * 4).fill(0);
      holes.forEach((h, i) => {
        const age = now() - h.born;
        flat.splice(i * 4, 4, h.col, h.y, h.half * Math.min(1, 0.4 + age * 8), clamp((h.life - age) / 0.8, 0, 1));
      });
      return {
        uRoll: [roll.at, sheet.loop], uSheet: [sheet.right, sheet.top, sheet.rod, act < 0 ? bottom : (phone ? bottom : sheet.rod + 4) * (1 - away) + from * away],
        uTorn: act >= 1.6 && act < 2.9 ? 1 : 0, uStrobe: roll.blur,
        uGrid: [pitch, sheet.step, sheet.bars, sheet.right / pitch], uHoles: flat,
        uSunAt: phone ? [ink.left + ink.width * 0.64, middle] : [ink.left + ink.width * 0.8, sheet.rod - 4],
        uFade: [still.left + 0.24 * still.width, still.left + 0.36 * still.width],
        uBeat: [beat.x, beat.y, clamp(1 - (now() - beat.at) / 0.65, 0, 1) ** 2],
      };
    },
  };
}

export const PIANO_ROLL: SurfaceSpec = {
  id: "piano-roll", picture: "pU1Vap8k2oFPuh5bffovmfi8vTQ",
  people: [[0.14, 1.01], [0.17, 0.78], [0.147, 0.72], [0.145, 0.5], [0.16, 0.36], [0.235, 0.34], [0.275, 0.4], [0.28, 0.24], [0.31, 0.09], [0.36, 0.09], [0.395, 0.25], [0.44, 0.55], [0.47, 0.76], [0.52, 0.5], [0.53, 0.25], [0.55, 0.03], [0.64, 0.03], [0.68, 0.2], [0.75, 0.48], [0.77, 1.01]],
  material: MATERIAL,
  uniforms: { uRoll: "vec2", uSheet: "vec4", uTorn: "float", uStrobe: "float", uGrid: "vec4", uHoles: `vec4[${MOST_HOLES}]`, uSunAt: "vec2", uFade: "vec2", uBeat: "vec3" },
  letters: "mine", heal: 3.2, rim: 0.3, alone: [0.4, 19, 31],
  area: (s) => (s.phone ? { left: 0, top: s.ink.top - 24, width: s.width, height: s.height } : { left: 0, top: 0, width: Math.max(s.still.left + 0.37 * s.still.width, s.ink.left + s.ink.width + 90), height: s.height }),
  play,
};
