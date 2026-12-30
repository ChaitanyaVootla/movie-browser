/** The wet flat as one sheet: a narrow strip under the title that becomes the picture's own mirror to its right. Pure; `FLAT_GLSL` is the same map. */
import { clamp, smoothstep } from "../kit";

export interface Flat {
  width: number;
  /** The title's water: the line its letters stand on, where the strip begins (y) and how deep it is on screen. */
  base: number;
  top: number;
  depth: number;
  /** The picture's water: its horizon (y), its depth on screen, and the line things over it are reflected in. */
  horizon: number;
  far: number;
  foot: number;
  /** Between these x the first becomes the second. */
  from: number;
  to: number;
}

/** Perspective: the far part of the sheet is squeezed. */
export const LEAN = 1.35;

export const seamAt = (f: Flat, x: number) => smoothstep(f.from, f.to, x);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The line on the water under a thing that hangs at `x`. */
export const groundAt = (f: Flat, x: number) => mix(f.base, f.foot, seamAt(f, x));

/** Screen y of depth `z` (0 far, 1 near) at `x`, and back. */
export function yAt(f: Flat, x: number, z: number): number {
  const s = seamAt(f, x);
  return mix(f.top, f.horizon, s) + mix(f.depth, f.far, s) * clamp(z, 0, 1) ** LEAN;
}
export function depthAt(f: Flat, x: number, y: number): number {
  const s = seamAt(f, x);
  return clamp((y - mix(f.top, f.horizon, s)) / mix(f.depth, f.far, s), 0, 1) ** (1 / LEAN);
}

export const FLAT_GLSL = `
uniform vec4 uFlat,uFlat2;
float seam(float x){return smoothstep(uFlat2.x,uFlat2.y,x);}
float depthOf(vec2 p){vec2 k=mix(uFlat.xy,uFlat.zw,seam(p.x));return pow(clamp((p.y-k.x)/k.y,0.,1.),${(1 / LEAN).toFixed(4)});}
`;
export const flatUniforms = (f: Flat): { uFlat: number[]; uFlat2: number[] } => ({
  uFlat: [f.top, f.depth, f.horizon, f.far],
  uFlat2: [f.from, f.to, f.base, f.width],
});
