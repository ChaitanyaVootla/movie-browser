/** American Horror Story: a bare bulb before old wallpaper. What bulb, paper and the ones behind it do; the look is in wall.glsl.ts. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { Pendulum } from "./swing";
import { HANDS, SHEETS, WALL_MATERIAL } from "./wall.glsl";

/** Where the photo's wall gives way to its window, in shares of the still. */
const WINDOW = 0.075;
/** The bare stretches of wall at both sides of the door: the cord hangs there where the title stands under or on the picture. */
const GAP = { left: 0.345, right: 0.632 };

const smooth = (k: number) => k * k * (3 - 2 * k);

/** The bare pointer over the hero, css px; the layer keeps it up to date. */
export const HOVER = { x: 0, y: 0, vx: 0, moves: 0 };

/** Where bulb, wall and rail are. Exported for the test. */
export function placeOf(s: SurfaceScene) {
  const { ink, still } = s;
  const k = clamp(ink.width / 500, 0.56, 1.3);
  const bottom = ink.top + ink.height;
  const beside = Math.max(still.left + WINDOW * still.width, ink.left + ink.width + 16 * k);
  // Where the title reaches over the woman at the window the wall still ends before her.
  const right = s.phone ? s.width + 80 : beside < still.left + 0.17 * still.width ? beside : still.left + WINDOW * still.width;
  // Where the title stands on the people there is no wall: only the lamp and its light.
  const open = right > 190 * k;
  const x = s.phone ? still.left + GAP.left * still.width : open ? Math.min(ink.left + ink.width * 0.8, right - 46 * k) : still.left + GAP.right * still.width;
  const y = Math.max(46 * k, ink.top - 47 * k);
  return { k, right, open, x, y, long: y + (s.phone ? 150 : 270) * k, most: s.phone ? 0.13 : !open ? 0.07 : 0.46, rail: bottom + (s.phone ? 400 : 99) * k, end: s.phone ? [bottom + 6, bottom + 74] : [s.height - 90 * k, s.height - 8], top: s.phone ? [ink.top - 58, ink.top - 6] : [-2, -1] };
}

interface Reach { x: number; y: number; turn: number; much: number }
interface Sheet { x: number; y: number; vx: number; turn: number; spin: number; age: number }

function play({ scene: s, field, bits, time, rng, toLetters }: Stage): Play {
  const at = placeOf(s);
  const { k, long } = at;
  const cord = new Pendulum(at.most);
  const pivot = { x: at.x, y: at.y - long };
  const hands: Reach[] = Array.from({ length: HANDS }, () => ({ x: 0, y: 0, turn: 0, much: 0 }));
  const tokens = hands.map(() => 0);
  const sheets: (Sheet | null)[] = Array.from({ length: SHEETS }, () => null);
  let [next, falling, seen, power, torn, low] = [0, 0, HOVER.moves, 1, 0, 1];
  const wall = { left: 10 * k, right: at.right - 24 * k, top: s.phone ? at.top[1] - 10 : 24 * k, bottom: s.phone ? at.end[0] : at.rail - 26 * k };

  const lamp = () => ({ x: pivot.x + Math.sin(cord.x) * long, y: pivot.y + Math.cos(cord.x) * long });
  const onWall = (x: number, y: number) => at.open && x < wall.right + 20 * k && y < wall.bottom + 20 * k && y > wall.top - 20 * k;
  const drop = (x: number, y: number, vx: number) => {
    if (!onWall(x, y)) return;
    sheets[falling++ % SHEETS] = { x, y, vx: clamp(vx, -160, 160) * k, turn: between(rng, -0.6, 0.6), spin: between(rng, -2.4, 2.4), age: 0.01 };
  };
  const crumbs = (x: number, y: number, n: number, speed: number) => {
    if (!onWall(x, y)) return;
    bits.throw({ kind: "crumb", n, x, y, wide: 16 * k, size: [0.8 * k, 3 * k], speed: speed * k, angle: -1.57, spread: 2.2, color: [0.6, 0.5, 0.36], life: 0.4 });
    bits.throw({ kind: "puff", n: 2, x, y, wide: 10 * k, size: [12 * k, 26 * k], speed: 22 * k, angle: -1.2, spread: 2, color: [0.46, 0.36, 0.25], life: 1.2 });
  };
  /** The paper tears off in a strip that runs out below. */
  const rip = (x: number, y: number, wide: number, down: number) => {
    let from = { x, y };
    for (let i = 0; i < 5; i++) {
      const to = { x: from.x + between(rng, -7, 7) * k, y: from.y + down / 5 };
      field.stroke(from.x, from.y, to.x, to.y, wide * (1.05 - i * 0.17) * between(rng, 0.8, 1.2), 11 - i);
      from = to;
    }
  };
  /** Somebody behind the paper presses a hand against it, feels about and lets go. */
  const feel = (x: number, y: number, seconds: number, delay: number, much = 1, tears = false) => {
    if (!at.open) return;
    const i = next++ % HANDS;
    const me = ++tokens[i];
    const h = hands[i];
    const place = { x: clamp(x, wall.left + 34 * k, wall.right - 30 * k), y: clamp(y, wall.top + 40 * k, wall.bottom - 20 * k), turn: between(rng, -0.45, 0.45) };
    const drift = between(rng, -14, 14) * k;
    time.over(seconds, (t) => {
      if (me !== tokens[i]) return;
      const come = smooth(clamp((t * seconds) / 0.42, 0, 1));
      const go = smooth(clamp(((1 - t) * seconds) / 0.6, 0, 1));
      Object.assign(h, { x: place.x + drift * smooth(t), y: place.y + 26 * k * smooth(clamp(t * 1.4 - 0.3, 0, 1)), turn: place.turn, much: t === 1 ? 0 : much * come * go * (1 + 0.1 * Math.sin(t * seconds * 7)) });
    }, delay);
    if (tears) time.after(delay + seconds * 0.62, () => {
      if (me !== tokens[i]) return;
      rip(h.x, h.y - 40 * k, 30 * k, 110 * k);
      crumbs(h.x, h.y, 5, 130);
      if (i % 2 === 0) drop(h.x, h.y, between(rng, -60, 60));
    });
  };

  // It hangs still only in empty houses: the first picture already swings.
  cord.x = at.most * 0.52;

  return {
    stroke: ({ from, to, speed, way }) => {
      field.stroke(from.x, from.y, to.x, to.y, (17 + 9 * Math.min(1, speed / 1800)) * between(rng, 0.7, 1.35) * k, 11);
      const b = lamp();
      if (Math.hypot(to.x - b.x, to.y - b.y) < 40 * k) cord.hold(Math.asin(clamp((to.x - pivot.x) / long, -0.9, 0.9)));
      else cord.push(clamp((to.x - from.x) * 0.0011, -0.035, 0.035), 0);
      if (Math.floor(way / (46 * k)) > torn) {
        crumbs(to.x, to.y, 2, 90);
        if (rng() < 0.7) rip(to.x, to.y, between(rng, 11, 22) * k, between(rng, 40, 100) * k);
      }
      if (Math.floor(way / (190 * k)) !== Math.floor((torn * 46) / 190)) drop(to.x, to.y, (to.x - from.x) * 4);
      torn = Math.floor(way / (46 * k));
    },
    click: (go, x, y) => {
      const b = lamp();
      // Away from the knock, and off the wall.
      const side = x < b.x ? 1 : -1;
      if (go === 1) {
        cord.push(side * at.most * 0.86, 0.22);
        rip(x, y - 22 * k, 34 * k, 96 * k);
        rip(x + between(rng, 16, 26) * k, y - 8 * k, 17 * k, 70 * k);
        crumbs(x, y, 9, 260);
        drop(x, y, side * 40);
      } else if (go === 2) {
        // Somebody knocks back: a hand where the visitor's was, then one more beside it.
        cord.push(side * at.most * 0.5, 0.12);
        // Not behind a letter: then above the title, where one sees it.
        const free = toLetters(x, y) > 24 * k ? y : s.ink.top - 14 * k;
        const other = x + (x > (wall.left + wall.right) / 2 ? -1 : 1) * 132 * k;
        feel(x, free, 2.7, 0.12, 1.25);
        feel(other, toLetters(other, free + 14 * k) > 20 * k ? free + 14 * k : s.ink.top - 8 * k, 2.3, 0.5, 1.1);
        if (power === 1) time.over(1.6, (t) => (power = 1 - 0.32 * Math.sin(Math.PI * t)));
      } else {
        // All of them at once, all round the title; the paper gives way under every hand, and there is only the wall.
        cord.push(side * at.most, 0.3);
        const { ink } = s;
        const round: [number, number][] = [[0.04, 0.05], [0.96, 0.06], [0.24, 0.36], [0.76, 0.4], [0.5, -0.05], [0.02, 0.86], [0.99, 0.8], [0.5, 0.72]];
        round.forEach(([u, v], i) => feel(ink.left + u * ink.width, ink.top + (v + 0.12) * ink.height, 2.5 - 0.09 * i, 0.1 + 0.1 * i, 1.15, i !== 2 && i !== 7));
        if (low === 1) time.over(3.4, (t) => (low = 1 - 0.5 * Math.sin(Math.PI * t)));
      }
    },
    alone: (turn) => {
      cord.push((turn % 2 ? -1 : 1) * at.most * (turn === 1 ? 0.12 : 0.5), 0.05);
      if (turn > 1) feel(between(rng, wall.left, wall.right), between(rng, wall.top + 30 * k, wall.bottom), 3, 0.8, 0.9);
    },
    step: (dt) => {
      // A hand that only goes by takes the bulb along.
      if (HOVER.moves !== seen) {
        seen = HOVER.moves;
        const b = lamp();
        if (Math.hypot(HOVER.x - b.x, HOVER.y - b.y) < 32 * k) cord.push(clamp(HOVER.vx / 9000, -0.09, 0.09), 0.01);
      }
      cord.step(dt);
      let flying = false;
      sheets.forEach((f, i) => {
        if (!f) return;
        f.age += dt;
        // Paper falls sideways as much as down.
        f.x += (f.vx * Math.exp(-f.age * 1.4) + Math.sin(f.age * 4.6 + i) * 74 * k) * dt;
        f.y += (46 + 150 * (1 - Math.exp(-f.age * 1.6)) + Math.cos(f.age * 9.2 + i * 2) * 34) * k * dt;
        f.turn += (f.spin * 0.4 + Math.cos(f.age * 4.6 + i) * 1.3) * dt;
        if (f.y > s.height + 60 * k) sheets[i] = null;
        else flying = true;
      });
      return !cord.resting || flying || hands.some((h) => h.much > 0);
    },
    values: () => {
      const b = lamp();
      return {
        uK: k, uLamp: [b.x, b.y, (116 + 120 * clamp(cord.z, -0.4, 0.6)) * k, power], uTilt: cord.x, uLow: low, uHigh: 21 * k,
        uWall: [at.right, at.rail, 36 * k, Number(at.open)], uEnd: at.end, uTop: at.top,
        uHands: hands.flatMap((h) => [h.x, h.y, h.turn, h.much]),
        uSheets: sheets.flatMap((f) => (f ? [f.x, f.y, f.turn, f.age] : [0, 0, 0, 0])),
      };
    },
  };
}

export const BARE_BULB: SurfaceSpec = {
  id: "bare-bulb",
  picture: "Y8gWy1oVQHDkc2TRlAgAAsaHVv",
  // All of them, from the boy at the table to the woman at the right.
  people: [
    [0, 0.8], [0.03, 0.69], [0.065, 0.655], [0.07, 0.6], [0.1, 0.57], [0.14, 0.6], [0.15, 0.7], [0.175, 0.72], [0.185, 0.5], [0.184, 0.33], [0.215, 0.18], [0.212, 0.09], [0.24, 0.055], [0.28, 0.1],
    [0.31, 0.22], [0.305, 0.6], [0.32, 0.82], [0.4, 0.74], [0.44, 0.64], [0.475, 0.49], [0.52, 0.47], [0.565, 0.5], [0.62, 0.5], [0.655, 0.42], [0.668, 0.26], [0.71, 0.24], [0.735, 0.35], [0.74, 0.1],
    [0.77, 0.02], [0.82, 0.08], [0.85, 0.62], [0.83, 0.92], [0.7, 0.975], [0.5, 0.93], [0.5, 0.87], [0.3, 0.86], [0.22, 0.99], [0, 1],
  ],
  material: WALL_MATERIAL,
  uniforms: {
    uK: "float", uLamp: "vec4", uTilt: "float", uLow: "float", uHigh: "float", uWall: "vec4", uEnd: "vec2", uTop: "vec2",
    uHands: `vec4[${HANDS}]`, uSheets: `vec4[${SHEETS}]`,
  },
  letters: "mine", heal: 5.5, rim: 0.12, alone: [0.4, 16, 28], follow: true,
  area: (s) => {
    const at = placeOf(s);
    return { left: 0, top: 0, width: Math.min(s.width, Math.max(at.right + 40 * at.k, at.x + 200 * at.k, s.ink.left + s.ink.width + 12)), height: s.phone ? at.end[1] : s.height };
  },
  play,
};
