/** The population of the universe: deterministic instance data for `SPRITE_VERT` (12 numbers each). Pure. */
import { between, createRng, type Rng } from "../kit";

export const FLOATS = 12;
export interface Census {
  stars: number;
  bright: number;
  galaxies: number;
  dust: number;
}
export const DESKTOP_CENSUS: Census = { stars: 5200, bright: 16, galaxies: 110, dust: 2200 };
export const PHONE_CENSUS: Census = { stars: 1900, bright: 6, galaxies: 44, dust: 800 };
export const headCount = (c: Census): number => c.stars + c.bright + c.galaxies + CLUMPS.length + c.dust;

/** Star colours as a telescope shows them: most of them pale, some blue, some amber. */
const STAR_TONES: readonly [number, number, number][] = [
  [1, 0.95, 0.88],
  [0.72, 0.83, 1],
  [0.9, 0.94, 1],
  [1, 0.78, 0.55],
  [1, 0.62, 0.42],
];
/** Atlas tiles by how common they are in a deep field: mostly small smooth ones, a few great spirals. */
const SMALL_TILES = [3, 7, 4, 3, 7, 1, 6, 4, 3, 5] as const;
/**
 * The great spirals, each with its own place once it is out (shares of the reach; they stay off the letters and the
 * friends), half size and depth (nearer = it passes the eye).
 */
const GREAT = [
  { x: -0.5, y: -0.36, z: 0.42, size: 60, tile: 0 },
  { x: -0.2, y: -0.4, z: 0.2, size: 32, tile: 2 },
  { x: -0.72, y: -0.4, z: 0.3, size: 38, tile: 1 },
  { x: 0.12, y: -0.4, z: 0.15, size: 34, tile: 0 },
  { x: 0.17, y: 0.02, z: 0.1, size: 22, tile: 6 },
  { x: 0.63, y: -0.3, z: 0.2, size: 30, tile: 1 },
  { x: 0.9, y: -0.2, z: 0.1, size: 24, tile: 2 },
  { x: -0.12, y: 0.5, z: 0.35, size: 44, tile: 0 },
  { x: -0.2, y: 0.12, z: 0.05, size: 17, tile: 4 },
  { x: -0.66, y: -0.44, z: 0.1, size: 15, tile: 6 },
] as const;
/** The clumps of new stars in the show's titles: fuzzy, white with a breath of green, the brightest things in the sky. */
const CLUMPS = [
  { x: -0.33, y: -0.24, z: 0.3, size: 104, light: 1 },
  { x: 0.27, y: -0.17, z: 0.1, size: 84, light: 0.9 },
  { x: -0.93, y: -0.4, z: 0.2, size: 92, light: 1 },
  { x: 0.97, y: -0.12, z: 0.15, size: 72, light: 0.5 },
  { x: -0.02, y: 0.4, z: 0.2, size: 66, light: 0.8 },
] as const;
/** The way to a place in the sky, undoing the perspective of `SPRITE_VERT`. */
const towards = (g: { x: number; y: number; z: number }): [number, number, number] => [g.x * (1 - g.z * 0.62), g.y * (1 - g.z * 0.62), g.z];

/** A direction on the sphere; `flat` < 1 keeps it nearer the picture plane. */
function direction(rng: Rng, flat: number): [number, number, number] {
  const z = between(rng, -1, 1) * flat;
  const a = rng() * Math.PI * 2;
  const s = Math.sqrt(1 - z * z);
  return [Math.cos(a) * s, Math.sin(a) * s, z];
}

export function populate(seed: number, census: Census): Float32Array {
  const rng = createRng(seed);
  const out = new Float32Array(headCount(census) * FLOATS);
  let i = 0;
  const add = (pos: readonly number[], look: readonly number[], tone: readonly number[]) => {
    out.set([...pos, ...look, ...tone], i);
    i += FLOATS;
  };
  for (let n = 0; n < census.stars; n++) {
    const mag = Math.pow(rng(), 5);
    const tone = STAR_TONES[Math.floor(rng() * STAR_TONES.length)];
    const power = 0.35 + 0.65 * rng();
    add([...direction(rng, 0.95), Math.pow(rng(), 0.6) * 1.08], [1.3 + 2.6 * mag, 0, 0, rng()], [tone[0] * power, tone[1] * power, tone[2] * power, 0]);
  }
  for (let n = 0; n < census.bright; n++) {
    const tone = STAR_TONES[n % 3];
    add([...direction(rng, 0.6), between(rng, 0.5, 1)], [between(rng, 13, 24), 1, 0, rng()], [tone[0] * 0.8, tone[1] * 0.8, tone[2] * 0.8, 0]);
  }
  for (let n = 0; n < census.galaxies; n++) {
    const great = n < GREAT.length;
    const tile = great ? GREAT[n].tile : SMALL_TILES[Math.floor(rng() * SMALL_TILES.length)];
    const size = great ? GREAT[n].size : 4 + 13 * Math.pow(rng(), 2.2);
    const dir = great ? towards(GREAT[n]) : direction(rng, 0.9);
    const red = great ? 0 : rng() * 0.5;
    const power = great ? 1 : 0.55 + 0.45 * rng();
    add([...dir, great ? 1 : Math.pow(rng(), 0.55) * 1.06], [size, 2, rng() * 6.28, rng()], [power, power * (1 - red * 0.35), power * (1 - red * 0.75), tile]);
  }
  for (const c of CLUMPS) add([...towards(c), 1], [c.size, 3, 0, rng()], [0.93 * c.light, c.light, 0.98 * c.light, rng() * 6]);
  for (let n = 0; n < census.dust; n++) {
    const fromLetters = rng() < 0.55 ? 1 : 0;
    add([rng(), rng(), fromLetters, 0], [between(rng, 0.7, 1.5), 4, 0, rng()], [between(rng, 0.5, 1), 0, 0, 0]);
  }
  return out;
}
