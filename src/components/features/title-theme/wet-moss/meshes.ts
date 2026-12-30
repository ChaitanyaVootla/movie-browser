/** Wet moss: the four meshes. Positions are shares of the length or the radius; the vertex shader puts them in place. */

export interface Mesh {
  points: Float32Array<ArrayBuffer>;
  order: Uint16Array<ArrayBuffer>;
}

/** One moss plant seen from the side: eight leaves on a stalk along +y. x y z, share of the way out along the leaf, side. */
export function sprigMesh(): Mesh {
  const points: number[] = [];
  const order: number[] = [];
  const leaves = 9;
  for (let i = 0; i < leaves; i++) {
    const a = i * 2.399 + 0.4;
    const up = i / (leaves - 1);
    const out = 0.66 - 0.46 * up;
    const y = 0.12 + 0.5 * up;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const at = points.length / 5;
    const put = (r: number, h: number, side: number, v: number) => points.push(dx * r - dz * side, h, dz * r + dx * side, v, Math.sign(side));
    put(0.02, y, 0, 0);
    put(out * 0.5, y + 0.2 + up * 0.08, 0.066, 0.5);
    put(out * 0.5, y + 0.2 + up * 0.08, -0.066, 0.5);
    put(out, y + 0.3 + up * 0.18, 0, 1);
    order.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
  }
  return { points: new Float32Array(points), order: new Uint16Array(order) };
}

/** Half a ball towards us, a little more than half. */
export function ballMesh(): Mesh {
  const points: number[] = [];
  const order: number[] = [];
  const [rings, sides] = [5, 14];
  for (let r = 0; r <= rings; r++) for (let i = 0; i < sides; i++) {
    const [t, a] = [(r / rings) * 1.65, (i / sides) * Math.PI * 2];
    points.push(Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t));
  }
  for (let r = 0; r < rings; r++) for (let i = 0; i < sides; i++) {
    const [a, b] = [r * sides + i, r * sides + ((i + 1) % sides)];
    order.push(a, b, a + sides, b, b + sides, a + sides);
  }
  return { points: new Float32Array(points), order: new Uint16Array(order) };
}

/** Bark: x y z, normal, along and around, tie. In css px. */
export function woodMesh(line: readonly { x: number; y: number; z: number; r: number; tie: number }[]): Mesh {
  const points: number[] = [];
  const order: number[] = [];
  const sides = 12;
  let along = 0;
  line.forEach((p, i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const [sx, sy] = [-(b.y - a.y) / l, (b.x - a.x) / l];
    if (i) along += Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y);
    for (let k = 0; k <= sides; k++) {
      const t = (k / sides) * Math.PI * 1.2 - Math.PI * 0.1;
      const [c, z] = [Math.cos(t), Math.sin(t)];
      const r = p.r * (1 + 0.09 * Math.sin(k * 2.3 + along * 0.05) + 0.05 * Math.sin(along * 0.17 + k));
      points.push(p.x + sx * c * r, p.y + sy * c * r, p.z + z * r, sx * c, sy * c, z, along, k / sides, p.tie);
    }
  });
  const row = sides + 1;
  for (let i = 0; i + 1 < line.length; i++) for (let k = 0; k < sides; k++) {
    const a = i * row + k;
    order.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
  }
  return { points: new Float32Array(points), order: new Uint16Array(order) };
}

/** A fern frond along +y: share along, share out, side (-1, 0 = stem, 1), share along the leaflet. */
export function frondMesh(): Mesh {
  const points: number[] = [];
  const order: number[] = [];
  const pairs = 19;
  const stem = 12;
  for (let i = 0; i <= stem; i++) {
    points.push(i / stem, -0.008 * (1.2 - i / stem), 0, 0, i / stem, 0.008 * (1.2 - i / stem), 0, 0);
    if (i) order.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  }
  for (let i = 0; i < pairs; i++) for (const side of [-1, 1]) {
    const t = 0.12 + (0.87 * (i + (side > 0 ? 0.5 : 0))) / pairs;
    const long = 0.27 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.8) + 0.012;
    const wide = 0.021 * (1.15 - 0.6 * t);
    const at = points.length / 4;
    for (const [q, w] of [[0, 0.5], [0.35, 1], [0.7, 0.72]] as const) {
      const y = t + q * long * 0.42;
      points.push(y - wide * w, side * q * long, side, q, y + wide * w, side * q * long, side, q);
    }
    points.push(t + long * 0.46, side * long, side, 1);
    order.push(at, at + 1, at + 2, at + 1, at + 3, at + 2, at + 2, at + 3, at + 4, at + 3, at + 5, at + 4, at + 4, at + 5, at + 6);
  }
  return { points: new Float32Array(points), order: new Uint16Array(order) };
}
