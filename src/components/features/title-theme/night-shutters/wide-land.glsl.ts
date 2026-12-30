/**
 * For props whose own shader paints the still's place on to the left (kit/surface): the same pieces as wide-land.ts, one
 * melting into the next, instead of the whole picture mirrored at its edge. Needs `uStillAt`.
 */
import { clamp, type Rect } from "../kit/geometry";

/**
 * Where in the still to read for `p`: x of the piece, x of what stands right of it, and how much of that one is seen.
 * Only places, no colours: every `still()` in a shader costs time when it is compiled. `P`: where the piece begins, how
 * wide it is, and how much of it melts, css px.
 */
export const GOES_ON = `
vec3 goesOn(vec2 p,vec3 P){
  float past=uStillAt.x+P.z-p.x,go=P.y-P.z,n=floor(past/go),f=past-n*go;
  return past<=0.?vec3(p.x,p.x,0.):vec3(P.x+P.y-f,n<.5?p.x:P.x+P.z-f,f<P.z?1.-smoothstep(0.,P.z,f):0.);
}
`;

/** The uniform for it: the piece as shares of the still, all 0 up to a page of about 1460 px, where the prop does as before. */
export const goesOn = (still: Rect, [u0, u1]: readonly [number, number], melt: number): [number, number, number] =>
  still.left > 500 ? [still.left + u0 * still.width, (u1 - u0) * still.width, melt * (u1 - u0) * still.width] : [0, 0, 0];

/** How far a wide page is wide: 0 up to about 1460 px, 1 from about 1560. */
export const wideness = (still: Rect): number => clamp((still.left - 500) / 100, 0, 1);
