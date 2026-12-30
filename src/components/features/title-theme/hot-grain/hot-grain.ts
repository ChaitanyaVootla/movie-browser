/** A photograph out of the zone: ash like snow, and what cannot be seen is struck into the film. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { HOT_GRAIN } from "./material";

const smooth = (k: number) => k * k * (3 - 2 * k);

function play({ scene: s, field, time, rng }: Stage): Play {
  const size = s.phone ? 0.8 : clamp(s.height / 540, 0.85, 1.35);
  const mode = s.phone ? 1 : s.still.left > 80 ? 0 : 2;
  /** The ash's own clock and how fast it goes. */
  let tick = 40;
  let pace = 1;
  let ash = 0.62;
  /** Seconds the ash still comes down; the finale holds everything while `hush` lasts. */
  let falls = 9;
  let hush = 0;
  let lie = 0.55;
  let near = 0;
  let dose = 0.12;
  let veil = 0;
  let blue = 0;
  const burst = { x: 0, y: 0, age: 9, seed: 1, much: 1 };
  let last = 0;
  /** Down to just below the title, never behind the texts. */
  const reach = s.ink.top + s.ink.height + (s.phone ? 26 : 46 * size);
  const only = () => {
    const me = ++last;
    return (go: (k: number) => void) => (k = 1) => {
      if (me === last) go(k);
    };
  };
  const strike = (x: number, y: number, much = 1) => Object.assign(burst, { x, y, much, age: 0, seed: 1 + Math.floor(rng() * 900) });
  const more = (seconds: number) => {
    if (hush <= 0) falls = Math.max(falls, seconds);
  };
  /** A new click takes back what the one before has left on the picture. */
  const clear = () => {
    const [v, b] = [veil, blue];
    if (v > 0) time.over(1, (k) => (veil = Math.min(veil, v * (1 - smooth(k)))));
    if (b > 0) time.over(1, (k) => (blue = Math.min(blue, b * (1 - smooth(k)))));
  };

  return {
    stroke: ({ from, to, speed }) => {
      more(4);
      near = 1;
      field.stroke(from.x, from.y, to.x, to.y, (21 + 8 * Math.min(1, speed / 2000)) * size, 10);
    },
    click: (go, x, y) => {
      const mine = only();
      clear();
      hush = 0;
      more(5);
      if (go === 1) {
        strike(x, y);
        field.press(x, y, 24 * size, 10);
      } else if (go === 2) {
        strike(x, y);
        field.press(x, y, 24 * size, 10);
        time.over(1.8, mine((k) => (veil = Math.max(veil, reach * smooth(k)))));
        time.over(2.8, mine((k) => (veil = reach * (1 - smooth(k)))), 3);
      } else {
        // Nothing falls any more. A light stands over the horizon; then it goes, and the ash comes down again.
        hush = 7;
        time.over(1.7, mine((k) => (blue = Math.max(blue, smooth(k)))), 0.5);
        time.over(2.2, mine((k) => (blue = 1 - smooth(k))), 5.4);
        time.after(7, mine(() => more(6)));
      }
    },
    alone: (turn) => {
      if (hush > 0) return;
      more(turn === 1 ? 6 : 5);
      if (turn % 2 === 1) strike(s.ink.left + s.ink.width * (0.25 + 0.5 * rng()), s.ink.top - 34 * size, 0.42);
    },
    step: (dt) => {
      falls -= dt;
      hush -= dt;
      const goes = hush > 0 ? 0 : falls > 0 ? 1 : 0;
      pace += (goes - pace) * (1 - Math.exp(-dt * (hush > 0 ? 2.6 : 1.5)));
      if (!goes && pace < 0.015) pace = 0;
      tick += dt * pace;
      lie = Math.min(1, lie + dt * pace * 0.012);
      ash += ((hush > 0 ? 0.9 : falls > 0 ? 0.62 : 0.5) - ash) * (1 - Math.exp(-dt * 0.8));
      near *= Math.exp(-dt * 1.1);
      if (near < 0.01) near = 0;
      dose = 0.12 * pace;
      burst.age = Math.min(9, burst.age + dt);
      return pace > 0 || near > 0 || burst.age < 4.2;
    },
    values: () => ({
      uK: size, uMode: mode, uTick: tick, uAsh: ash, uLie: lie, uDose: [dose, near, burst.much], uTracks: [burst.x, burst.y, burst.age, burst.seed], uVeil: veil, uBlue: blue,
    }),
  };
}

export const HOT_FILM: SurfaceSpec = {
  id: "hot-grain",
  picture: "hXrhjsMjsFXBS1jbjdlBNqOeXOR",
  people: [[0.63, 0.505], [0.645, 0.465], [0.68, 0.445], [0.705, 0.455], [0.715, 0.478], [0.735, 0.48], [0.755, 0.51], [0.765, 0.475], [0.8, 0.443], [0.81, 0.46], [0.83, 0.465], [0.845, 0.52], [0.853, 0.6], [0.846, 0.7], [0.83, 0.79], [0.802, 0.86], [0.8, 1], [0.6, 1], [0.487, 0.94], [0.479, 0.86], [0.483, 0.76], [0.5, 0.75], [0.51, 0.8], [0.53, 0.83], [0.547, 0.8], [0.564, 0.86], [0.563, 0.945], [0.61, 0.985], [0.655, 0.905], [0.665, 0.83], [0.675, 0.75], [0.673, 0.62], [0.655, 0.612], [0.65, 0.585], [0.632, 0.55]],
  material: HOT_GRAIN,
  uniforms: { uK: "float", uMode: "float", uTick: "float", uAsh: "float", uLie: "float", uDose: "vec3", uTracks: "vec4", uVeil: "float", uBlue: "float" },
  letters: "mine",
  heal: 8,
  rim: 0,
  alone: [2, 14, 24],
  play,
};
