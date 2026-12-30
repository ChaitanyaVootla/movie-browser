/** The lamp's turned parts as rings, in shade radii from the end of the cord: enamel shade, brass holder, glass. Pure. */
export const RING_FLOATS = 6;
type P = readonly [r: number, y: number];

const SHADE_OUT: P[] = [[0.17, 0.4], [0.19, 0.425], [0.2, 0.46], [0.26, 0.5], [0.38, 0.55], [0.52, 0.615], [0.66, 0.695], [0.79, 0.785], [0.9, 0.875], [0.965, 0.94], [1.0, 0.968], [1.022, 0.982], [1.026, 0.998], [1.012, 1.01], [0.992, 1.008]];
const SHADE_IN: P[] = [[0.992, 1.008], [0.978, 0.985], [0.95, 0.95], [0.885, 0.888], [0.775, 0.798], [0.645, 0.708], [0.505, 0.628], [0.365, 0.565], [0.24, 0.515], [0.13, 0.5]];
const HOLDER: P[] = [[0.001, -0.03], [0.045, -0.03], [0.055, 0.03], [0.075, 0.06], [0.125, 0.085], [0.135, 0.12], [0.135, 0.25], [0.15, 0.262], [0.15, 0.3], [0.135, 0.312], [0.135, 0.37], [0.175, 0.385], [0.18, 0.415], [0.12, 0.44], [0.12, 0.64], [0.001, 0.645]];
const GLASS: P[] = [[0.1, 0.56], [0.105, 0.7], [0.122, 0.8], [0.162, 0.9], [0.206, 0.99], [0.234, 1.08], [0.24, 1.16], [0.226, 1.235], [0.192, 1.31], [0.14, 1.375], [0.08, 1.42], [0.03, 1.437], [0.001, 1.44]];

/** Triangles: ring radius, y, normal (out, down), angle, material. */
export function turned(profile: readonly P[], mat: number, sides: number, inward = false): number[] {
  const out: number[] = [];
  const normal = profile.map((_, i) => {
    const [a, b] = [profile[Math.max(0, i - 1)], profile[Math.min(profile.length - 1, i + 1)]];
    const [dr, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dr, dy) || 1;
    const s = inward ? -1 : 1;
    return [(dy / l) * s, (-dr / l) * s];
  });
  const put = (i: number, k: number) => out.push(profile[i][0], profile[i][1], normal[i][0], normal[i][1], (k / sides) * Math.PI * 2, mat);
  for (let i = 0; i + 1 < profile.length; i++) {
    for (let k = 0; k < sides; k++) {
      put(i, k);
      put(i + 1, k);
      put(i + 1, k + 1);
      put(i, k);
      put(i + 1, k + 1);
      put(i, k + 1);
    }
  }
  return out;
}

export function lampBody(sides: number): { solid: Float32Array; glass: Float32Array } {
  return {
    // Going down the inside from the rim the wall lies outwards: its normal looks at the axis.
    solid: new Float32Array([...turned(SHADE_OUT, 0, sides), ...turned(SHADE_IN, 1, sides), ...turned(HOLDER, 2, 20)]),
    glass: new Float32Array(turned(GLASS, 3, 28)),
  };
}
