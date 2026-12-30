/** A jacketed slug: a round-nosed solid of revolution along x, one unit long, nose at +x. Pure. */

const RADIUS = 0.3;
const SHOULDER = 0.0;
const BASE = -0.5;

/** The profile, the same formula as PROFILE_GLSL. */
export function radiusAt(x: number): number {
  if (x <= BASE || x >= 0.5) return 0;
  if (x < BASE + 0.045) return RADIUS * (0.86 + 0.14 * Math.sqrt(1 - (1 - (x - BASE) / 0.045) ** 2));
  if (x < SHOULDER) return RADIUS;
  const u = (x - SHOULDER) / (0.5 - SHOULDER);
  return RADIUS * Math.pow(Math.max(0, 1 - Math.pow(u, 2.15)), 0.56);
}
export const PROFILE_GLSL = `
float radiusAt(float x){if(x<-.455)return .3*(.86+.14*sqrt(max(0.,1.-pow(1.-(x+.5)/.045,2.))));if(x<0.)return .3;
 return .3*pow(max(0.,1.-pow(x/.5,2.15)),.56);}
`;

/** Triangles: position (3) + normal (3) for each vertex. */
export function bulletMesh(around = 48): Float32Array {
  const xs: number[] = [BASE + 0.0001, BASE + 0.004, BASE + 0.014, BASE + 0.028, BASE + 0.045];
  for (let i = 1; i <= 5; i++) xs.push(BASE + 0.045 + ((SHOULDER - BASE - 0.045) * i) / 5);
  for (let i = 1; i <= 22; i++) xs.push(SHOULDER + (0.5 - SHOULDER) * Math.sin((i / 22) * Math.PI * 0.5) * 0.99995);
  const ring = xs.map((x) => {
    const e = 0.0015;
    const r = Math.max(0.0005, radiusAt(x));
    const slope = (radiusAt(Math.min(0.4999, x + e)) - radiusAt(Math.max(BASE + 0.0002, x - e))) / (Math.min(0.4999, x + e) - Math.max(BASE + 0.0002, x - e));
    const l = Math.hypot(1, slope);
    return { x, r, nx: -slope / l, nr: 1 / l };
  });
  const out: number[] = [];
  const point = (k: number, a: number) => {
    const t = (a / around) * Math.PI * 2;
    const { x, r, nx, nr } = ring[k];
    out.push(x, r * Math.cos(t), r * Math.sin(t), nx, nr * Math.cos(t), nr * Math.sin(t));
  };
  for (let k = 0; k < ring.length - 1; k++) {
    for (let a = 0; a < around; a++) {
      for (const [i, j] of [
        [k, a],
        [k + 1, a],
        [k + 1, a + 1],
        [k, a],
        [k + 1, a + 1],
        [k, a + 1],
      ]) point(i, j);
    }
  }
  // The flat base, dished a little by its normal.
  for (let a = 0; a < around; a++) {
    const flat = (r: number, i: number) => {
      const t = (i / around) * Math.PI * 2;
      out.push(BASE + 0.0001, r * Math.cos(t), r * Math.sin(t), -1, 0.16 * Math.cos(t) * (r > 0 ? 1 : 0), 0.16 * Math.sin(t) * (r > 0 ? 1 : 0));
    };
    flat(0, a);
    flat(ring[0].r, a);
    flat(ring[0].r, a + 1);
  }
  return new Float32Array(out);
}

/** A plane as the shader keeps it: the solid stays where n.x + w > 0. */
export type Plane = [number, number, number, number];
export const WHOLE: Plane = [0, 0, 0, 1];
