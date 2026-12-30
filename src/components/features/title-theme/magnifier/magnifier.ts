/** Sherlock: a heavy magnifying glass on the old wallpaper. Where it goes and what it finds; the look is in glass.glsl.ts. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { Carried } from "./carry";
import { GLASS_MATERIAL, MINE, PRINTS, THREADS } from "./glass.glsl";
import { WORDS } from "./marks";

/** Middle of the letters of the title, in shares of its width. */
const LETTERS = { S: 0.045, E: 0.306, L: 0.53, O: 0.66, C: 0.81, K: 0.95 };
/** The yellow face on the photo's wall, and where the older man begins; shares of the still. */
const FACE = { x: 0.234, y: 0.3 };
const MAN = 0.462;

const smooth = (k: number) => k * k * (3 - 2 * k);

/** Where glass, wall and all that is hidden are. Exported for the test. */
export function placeOf(s: SurfaceScene) {
  const { ink, still } = s;
  const k = clamp(ink.width / 500, 0.6, 1.3);
  const bottom = ink.top + ink.height;
  const letter = (u: number) => ({ x: ink.left + u * ink.width, y: ink.top + ink.height * 0.5 });
  const man = still.left + MAN * still.width;
  // Room for the handle right of the title, before the older man? Otherwise the glass lies on the S and the handle points up.
  const room = !s.phone && man - (ink.left + ink.width) > 190 * k;
  const open = s.phone || room || still.left > 0.06 * s.width;
  const home = letter(s.phone ? LETTERS.K : room ? 0.985 : LETTERS.S);
  const face = { x: still.left + FACE.x * still.width, y: still.top + FACE.y * still.height };
  const high = ink.top - 92 * k;
  const notes: [number, number, number][] = s.phone
    ? [[0, 0, 0], [still.left + 0.03 * still.width, still.top + 0.52 * still.height, 30], [0, 0, 0]]
    : !open ? [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
    : high < 40 * k ? [[ink.left + 0.02 * ink.width, 14 * k, 44 * k], [0, 0, 0], [0, 0, 0]]
    : [[ink.left + 0.03 * ink.width, high, 50 * k], [ink.left + 0.56 * ink.width, ink.top - 156 * k, 60 * k], room ? [ink.left + ink.width + 34 * k, bottom + 52 * k, 42 * k] : [0, 0, 0]];
  return {
    k, r: Math.max(40, 63 * k), open, room, home, face, letter, notes,
    turn: s.phone ? -1.32 : room ? 0.17 : -1.42,
    wall: s.phone ? [s.width + 8, s.width + 9] : [still.left + 0.36 * still.width, man - 6 * k],
    end: s.phone ? [bottom + 4, bottom + 70] : [Math.min(s.height, still.top + still.height) - 120 * k, Math.min(s.height, still.top + still.height) - 8],
    top: s.phone ? [ink.top - 62, ink.top - 12] : [-2, -1],
  };
}

/** The red thread: from the scrawls over the letters to the yellow face. */
function threadsOf(s: SurfaceScene): number[] {
  const at = placeOf(s);
  const { k } = at;
  const { ink } = s;
  const word = (i: number, u: number, v: number) => {
    const [x, y, size] = at.notes[i];
    return size > 0 ? { x: x + u * WORDS.spans[i].wide * size, y: y + v * size } : null;
  };
  const pins = [
    word(0, -0.03, 0.4), { x: ink.left + 0.236 * ink.width, y: ink.top + 6 * k }, word(0, 0.97, 0.9), { x: ink.left + 0.59 * ink.width, y: ink.top + ink.height - 9 * k },
    word(1, 0.02, 1.2), word(1, 0.98, 0.35), { x: at.face.x - 34 * k, y: at.face.y + 6 * k }, at.room ? word(2, 0.5, -0.12) : null,
  ].filter((p) => p !== null);
  const list = pins.slice(1).map((p, i) => [pins[i].x, pins[i].y, p.x, p.y]);
  return Array.from({ length: THREADS }, (_, i) => list[i] ?? [0, 0, 0, 0]).flat();
}

function play({ scene: s, bits, time, rng, toPeople }: Stage): Play {
  const at = placeOf(s);
  const { k, r, home } = at;
  const glass = new Carried(home, at.turn);
  const threads = threadsOf(s);
  const { S, E, L, O, C, K } = LETTERS;
  const spot = (u: number, dy: number, size: number, turn: number) => [at.letter(u).x, at.letter(u).y + dy * k, size * k, turn];
  const prints = [
    ...spot(K, 1, 21, 0.35), ...spot(O, -2, 20, -0.5), ...spot(E, 5, 19, 0.2), ...spot(S, -3, 21, -0.2), ...spot(C, -52, 18, 0.7), ...spot(L, 58, 19, -0.9),
    ...(at.open ? [at.face.x + 4 * k, at.face.y + 92 * k, 22 * k, 0.5] : [0, 0, 0, 0]),
  ];
  const mine: number[] = Array.from({ length: MINE * 4 }, () => 0);
  let [clock, until, added, act, flash, glide, web, all, front] = [0, -1, 0, 0, 0, -2, 0, 0, 0];
  const wave = { x: 0, y: 0, r: 0, much: 0 };
  let after: (() => void) | null = null;

  const shine = (seconds = 0.9, delay = 0) => time.over(seconds, (t) => ([glide, flash] = [-1.6 + 3.2 * t, t === 1 ? 0 : 1]), delay);
  glass.landed = () => {
    if (glass.lift > 0.02) return;
    shine();
    bits.throw({ kind: "puff", n: 5, x: glass.x, y: glass.y + r * 0.8, wide: r * 0.9, size: [8 * k, 20 * k], speed: 36 * k, angle: 1.57, spread: 2.6, color: [0.36, 0.44, 0.45], life: 0.9 });
  };
  /** Carried there, laid down after `seconds`; then `next`. */
  const carry = (x: number, y: number, seconds: number, up = 1, firm = 1, next: (() => void) | null = null) => {
    glass.go(clamp(x, 0, s.width), clamp(y, 0, s.height - 30 * k), up, firm);
    until = clock + seconds;
    after = next;
  };
  const back = () => carry(home.x, home.y, 0.75, 0.8, 0.7);
  const touch = (x: number, y: number) => {
    // On a phone the finger holds the handle: the glass stands above it.
    const place = { x, y: s.phone ? y - 62 * k : y };
    // Nobody keeps a glass on his face: there it is only held, then it goes home.
    return { ...place, leave: toPeople(place.x, place.y) < r * 0.35 ? back : null };
  };

  return {
    stroke: ({ to }) => {
      act++;
      const p = touch(to.x, to.y);
      carry(p.x, p.y, 0.32, 1, 3.4, p.leave);
    },
    click: (go, x, y) => {
      const me = ++act;
      const p = touch(x, y);
      // Whoever touches the wall leaves a print; the glass finds it.
      mine.splice((added++ % MINE) * 4, 4, x, y, 20 * k, between(rng, -0.8, 0.8));
      if (go === 1) {
        carry(p.x, p.y, 0.62, 1, 1.5, p.leave);
        glass.knock(between(rng, 1.6, 2.4) * (x < glass.x ? 1 : -1));
        shine(0.8, 0.1);
      } else if (go === 2) {
        // The lamp of the forensics: a ring of light goes out from the hand and shows what it passes.
        carry(p.x, p.y, 1.15, 0.8, 1.2, p.leave);
        const far = Math.max(430 * k, s.phone ? 300 : 0);
        time.over(1.75, (t) => Object.assign(wave, { x, y, r: 20 * k + far * t ** 0.8, much: Math.min(1, t * 9) * (1 - smooth(clamp(t * 2.4 - 1.4, 0, 1))) }));
      } else {
        // The mind palace: the glass runs along the title, everything it has passed stays, the thread ties it together. Then nothing.
        const y0 = at.letter(0).y;
        const end = at.open ? { x: at.face.x, y: at.face.y } : at.letter(1.02);
        web = 0;
        carry(ends(0.02), y0, 9, 1, 1.4);
        time.over(1.7, (t) => {
          if (me !== act) return;
          glass.go(ends(0.02 + 1.0 * smooth(t)), y0 - 5 * k * Math.sin(t * 9), 1, 2.6);
        }, 0.55);
        time.over(0.9, (t) => me === act && glass.go(ends(1.02) + (end.x - ends(1.02)) * smooth(t), y0 + (end.y - y0) * smooth(t), 1, 2.6), 2.25);
        time.after(0.5, () => me === act && ([front, all] = [glass.x, 1]));
        time.over(3.2, () => me === act && (front = Math.max(front, glass.x)), 0.55);
        time.over(1.3, (t) => me === act && (front = Math.max(front, glass.x + 320 * k * t)), 3);
        time.over(2.5, (t) => (web = THREADS * smooth(t)), 0.9);
        time.over(1.1, (t) => (all = 1 - smooth(t)), 4.7);
        time.after(3.9, () => me === act && back());
      }
    },
    alone: (turn) => {
      const me = act;
      if (turn === 1) {
        // Along the title and back, so that everybody sees what it does.
        carry(home.x, home.y, 4.6, 0.55, 1.3);
        const way = at.home.x > s.ink.left + s.ink.width * 0.5 ? E : K;
        const from = (at.home.x - s.ink.left) / s.ink.width;
        time.over(4.2, (t) => me === act && glass.go(ends(from + (way - from) * smooth(t < 0.5 ? t * 2 : 2 - t * 2)), home.y, t === 1 ? 0 : 0.55, 2.4));
        return;
      }
      const [x, y] = turn % 2 || !at.open ? [ends(turn % 4 < 2 ? O : S), home.y] : [ends(0.3), Math.max(at.r, s.ink.top - 66 * k)];
      carry(x, y, 0.9, 0.8, 0.6);
      time.after(3.6, () => me === act && back());
    },
    step: (dt) => {
      clock += dt;
      if (until >= 0 && clock >= until) {
        until = -1;
        const next = after;
        after = null;
        if (next) next();
        else glass.lay();
      }
      glass.step(dt);
      return until >= 0 || !glass.resting;
    },
    values: () => ({
      uK: k, uWall: [Number(at.open), ...at.wall, Number(s.phone)], uEnd: at.end, uTop: at.top,
      uLens: [glass.x, glass.y - 9 * k * glass.lift, r * (1 + 0.07 * glass.lift), glass.lift], uTurn: glass.turn,
      uGlint: clamp((glass.x - home.x) / (400 * k), -1, 1), uFlash: flash, uGlide: glide,
      uWave: [wave.x, wave.y, wave.r, wave.much], uSweep: [front, all], uWeb: all > 0 ? web : THREADS,
      uFace: [at.face.x, at.face.y, 0.075 * s.still.width], uNotes: at.notes.flat(), uPrints: prints, uMine: mine, uThreads: threads,
    }),
  };

  function ends(u: number): number {
    return s.ink.left + u * s.ink.width;
  }
}

export const MAGNIFIER: SurfaceSpec = {
  id: "magnifier",
  picture: "fqPIrIatL7teNAgUKeyiI0sy0md",
  // The older man standing, then the one in the armchair; one outline.
  people: [[0.42, 1], [0.428, 0.79], [0.45, 0.7], [0.462, 0.6], [0.462, 0.42], [0.476, 0.26], [0.51, 0.2], [0.505, 0.12], [0.53, 0.065], [0.562, 0.08], [0.568, 0.17], [0.61, 0.25], [0.62, 0.42], [0.65, 0.4], [0.69, 0.43], [0.735, 0.52], [0.8, 0.66], [0.85, 0.73], [0.84, 1]],
  material: GLASS_MATERIAL,
  uniforms: {
    uK: "float", uWall: "vec4", uEnd: "vec2", uTop: "vec2", uLens: "vec4", uTurn: "float", uGlint: "float", uFlash: "float", uGlide: "float",
    uWave: "vec4", uSweep: "vec2", uWeb: "float", uFace: "vec3", uNotes: "vec3[3]", uPrints: `vec4[${PRINTS}]`, uMine: `vec4[${MINE}]`, uThreads: `vec4[${THREADS}]`,
  },
  letters: "mine", heal: 2, rim: 0, alone: [0.4, 16, 28],
  play,
};
