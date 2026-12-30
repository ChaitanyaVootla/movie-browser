/** Signs of nobody's language (pure): brush strokes put together like the old ones, but every sign has a curl, which no real character has. */
import { between, type Rng } from "../kit/rng";

/** Points of one brush stroke: x, y in a square of -0.5..0.5 and the brush's half width. */
export type Stroke = [x: number, y: number, w: number][];

const N = 13;
type P = readonly [number, number];

/** A bent stroke; `press` is how hard the brush is pressed at the start, the middle and the end. */
function bent(a: P, b: P, c: P, press: readonly [number, number, number]): Stroke {
  return Array.from({ length: N }, (_, i) => {
    const t = i / (N - 1);
    const u = 1 - t;
    const w = u * u * press[0] + 2 * u * t * press[1] + t * t * press[2];
    return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], w * 1.18] as [number, number, number];
  });
}

const across = (x0: number, x1: number, y: number): Stroke => bent([x0, y + 0.015], [(x0 + x1) / 2, y - 0.045], [x1, y - 0.02], [0.05, 0.026, 0.056]);
const down = (x: number, y0: number, y1: number, tip = 0.012): Stroke => bent([x - 0.012, y0], [x + 0.015, (y0 + y1) / 2], [x, y1], [0.056, 0.038, tip]);
const left = (x: number, y: number, w: number, h: number): Stroke => bent([x, y], [x - w * 0.25, y + h * 0.7], [x - w, y + h], [0.052, 0.042, 0.004]);
const right = (x: number, y: number, w: number, h: number): Stroke => bent([x, y], [x + w * 0.3, y + h * 0.65], [x + w, y + h], [0.012, 0.045, 0.072]);
const dot = (x: number, y: number, a: number): Stroke => bent([x, y], [x + Math.cos(a) * 0.05, y + Math.sin(a) * 0.05], [x + Math.cos(a) * 0.09, y + Math.sin(a) * 0.09], [0.014, 0.05, 0.042]);
/** The curl: a brush that goes round and does not quite come home. */
function curl(x: number, y: number, r: number, from: number, way: 1 | -1): Stroke {
  return Array.from({ length: N + 5 }, (_, i) => {
    const t = i / (N + 4);
    const a = from + way * t * 5.4;
    const q = r * (1 - 0.42 * t);
    return [x + Math.cos(a) * q, y + Math.sin(a) * q * 0.88, 0.05 - 0.034 * t] as [number, number, number];
  });
}

/** `kind` 0..4 picks the build, so that neighbours differ. */
export function sign(rng: Rng, kind = Math.floor(rng() * 5)): Stroke[] {
  const j = () => between(rng, -0.025, 0.025);
  const way = rng() < 0.5 ? 1 : -1;
  if (kind === 0) return [across(-0.4, 0.4, -0.26 + j()), down(-0.12 + j(), -0.46, 0.06), curl(0.1, 0.2, 0.2, -2.2, way), left(-0.16, -0.02, 0.26, 0.4), dot(0.28, -0.1, 0.9)];
  if (kind === 1) return [curl(-0.02, -0.27, 0.17, 2.6, way), across(-0.42, 0.42, 0.02 + j()), left(-0.04, 0.04, 0.36, 0.42), right(0.02, 0.06, 0.4, 0.38), dot(0, 0.28, 1.4)];
  if (kind === 2) return [down(-0.3, -0.42, 0.44, 0.03), across(-0.3, 0.12, -0.32 + j()), across(-0.28, 0.06, -0.04 + j()), curl(0.24, 0.02, 0.18, -1.4, way), right(-0.02, 0.2, 0.44, 0.24)];
  if (kind === 3) return [dot(-0.26, -0.42, 1.0), dot(0.0, -0.46, 1.4), dot(0.26, -0.44, 2.1), across(-0.36, 0.36, -0.18 + j()), curl(0, 0.17, 0.24, -1.6, way), down(0.02, -0.16, 0.46)];
  return [across(-0.2, 0.42, -0.36 + j()), down(0.3, -0.36, 0.42, 0.03), curl(-0.16, -0.06, 0.18, 0.4, way), across(-0.42, 0.14, 0.24 + j()), dot(-0.1, 0.38, 0.6)];
}
