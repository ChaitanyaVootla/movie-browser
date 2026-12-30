/** The camera over the cup and the light on it: plain matrices (column-major). Unit = the cup's rim radius. */
export type Vec = readonly [number, number, number];

export const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: Vec): Vec => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export function multiply(a: readonly number[], b: readonly number[]): number[] {
  const out = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
}

/** World to a camera at `eye` that looks at `at`. */
export function lookAt(eye: Vec, at: Vec): number[] {
  const z = unit(add(eye, at, -1));
  const x = unit(cross([0, 1, 0], z));
  const y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}

/** What the cup's canvas shows, in rim radii round the middle of the cup's foot, at the cup's distance. */
export const FRAME = { left: -2.25, right: 2.25, bottom: -1.2, top: 3.35 };
/** How steeply we look down into it, and from how far (a long lens: the cup stands in front of a portrait). */
export const PITCH = 0.53;
export const DISTANCE = 11;

export const EYE: Vec = [0, Math.sin(PITCH) * DISTANCE, Math.cos(PITCH) * DISTANCE];
const VIEW = lookAt(EYE, [0, 0, 0]);
const NEAR = 5;
const FAR = 17;

/** World to clip space for the canvas described by FRAME. */
export const CAMERA: readonly number[] = (() => {
  const s = NEAR / DISTANCE;
  const { left: l, right: r, bottom: b, top: t } = FRAME;
  const frustum = [2 / (r - l) / s * NEAR, 0, 0, 0, 0, 2 / (t - b) / s * NEAR, 0, 0, (r + l) / (r - l), (t + b) / (t - b), -(FAR + NEAR) / (FAR - NEAR), -1, 0, 0, (-2 * FAR * NEAR) / (FAR - NEAR), 0];
  return multiply(frustum, VIEW);
})();

/** The lamp: right of us, above, a little in front, as on his forehead. */
export const KEY: Vec = unit([0.62, 0.86, 0.5]);

/** World to the lamp's own flat view (an orthographic box round cup and saucer), 0..1 on all axes. */
export const LAMP: readonly number[] = (() => {
  const v = lookAt(add([0, 0.9, 0], KEY, 6), [0, 0.9, 0]);
  const s = 1 / 2.7;
  return multiply([s, 0, 0, 0, 0, s, 0, 0, 0, 0, -1 / 3.6, 0, 0, 0, -6 / 3.6, 1], v);
})();
