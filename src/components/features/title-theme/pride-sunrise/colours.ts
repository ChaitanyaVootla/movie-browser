/** The colours of the sky and of the disc while the sun climbs: night, dawn, the red of the opening shot, the gold of the still. Pure. */
type Rgb = readonly [number, number, number];
/** From the sun outwards. */
export const STOPS = 6;
type Ramp = readonly [Rgb, Rgb, Rgb, Rgb, Rgb, Rgb];

const NIGHT: Ramp = [
  [30, 34, 72],
  [22, 26, 62],
  [15, 18, 48],
  [10, 12, 35],
  [6, 8, 25],
  [4, 5, 17],
];
const DAWN: Ramp = [
  [255, 128, 22],
  [232, 66, 12],
  [160, 26, 12],
  [92, 11, 14],
  [46, 6, 18],
  [20, 4, 17],
];
const RED: Ramp = [
  [255, 186, 44],
  [252, 116, 18],
  [230, 66, 14],
  [174, 32, 16],
  [108, 18, 24],
  [60, 13, 30],
];
const DAY: Ramp = [
  [255, 214, 88],
  [255, 180, 54],
  [252, 142, 38],
  [232, 110, 44],
  [184, 86, 60],
  [122, 66, 74],
];
const STEPS: readonly (readonly [number, Ramp])[] = [
  [-1, NIGHT],
  [0, DAWN],
  [0.5, RED],
  [1, DAY],
];

/** `level`: -1 night, 0 before dawn, 0.5 red, 1 day. Squared light, ready for the shader. */
export function skyRamp(level: number, out: Float32Array = new Float32Array(STOPS * 3)): Float32Array {
  const g = Math.max(-1, Math.min(1, level));
  let i = 0;
  while (i < STEPS.length - 2 && g > STEPS[i + 1][0]) i++;
  const [a, from] = STEPS[i];
  const [b, to] = STEPS[i + 1];
  const t = (g - a) / (b - a);
  for (let s = 0; s < STOPS; s++) for (let c = 0; c < 3; c++) out[s * 3 + c] = ((from[s][c] * (1 - t) + to[s][c] * t) / 255) ** 2;
  return out;
}
