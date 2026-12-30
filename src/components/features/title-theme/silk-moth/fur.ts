/** Its coat, strand by strand (each a thin blade in the shader), and the few round parts under it. Built once, in slices. */
import { createRng, type Rng } from "../kit";
import { B_FEELER, B_HEAD, B_LEG, B_RING, B_THORAX, FEELER, HEAD, legPair, legSide, LEGS, RING_LONG, RINGS, THORAX } from "./anatomy";
import { norm, type V3 } from "./vec";

/** root 3, normal 3, lie 3, (length, width, stiffness, shade) 4, (colour, root darkness or 2 + gloss for a round part) 4, bone 1. */
export const STRAND = 18;
export const STRAND_SIZES = [3, 3, 3, 4, 4, 1] as const;

const linear = (r: number, g: number, b: number): V3 => [(r / 255) ** 2.2, (g / 255) ** 2.2, (b / 255) ** 2.2];
const CREAM = linear(228, 214, 184);
const ASH = linear(156, 147, 133);
const BONE = linear(196, 172, 132);
const RUST = linear(176, 88, 40);
const UMBER = linear(92, 60, 38);
const DARK = linear(38, 26, 19);

export function* growCoat(density: number): Generator<void, Float32Array, void> {
  const out: number[] = [];
  const rng: Rng = createRng(274);
  const put = (p: V3, n: V3, d: V3, l: number, w: number, stiff: number, c: V3, root: number, bone: number) => {
    out.push(...p, ...n, ...d, l, w, stiff, rng(), ...c, root, bone);
  };
  const tint = (a: V3, b: V3, t: number): V3 => {
    const k = Math.max(0, Math.min(1, t));
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  };
  const tube = (p: V3, d: V3, l: number, w: number, c: V3, bone: number, gloss = 0) => put(p, [0, 1, 0], d, l, w, 1, c, 2 + gloss, bone);
  const ball = (): V3 => {
    const z = rng() * 2 - 1;
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(1 - z * z);
    return [r * Math.cos(a), z, r * Math.sin(a)];
  };
  /** A coat over an egg: `lie` = where the hair points, `paint` = its colour there. */
  const egg = (count: number, half: V3, at: V3, bone: number, long: [number, number], wide: number, lie: (n: V3) => V3, paint: (n: V3) => V3, stiff = 0.25) => {
    for (let i = 0; i < count; i++) {
      const n = ball();
      const p: V3 = [at[0] + n[0] * half[0] * 0.9, at[1] + n[1] * half[1] * 0.9, at[2] + n[2] * half[2] * 0.9];
      const l = long[0] + (long[1] - long[0]) * rng();
      const c = paint(n);
      const s = 0.78 + 0.44 * rng();
      put(p, norm([n[0] / half[0], n[1] / half[1], n[2] / half[2]]), lie(n), l, wide * (0.75 + 0.6 * rng()), stiff + 0.2 * rng(), [c[0] * s, c[1] * s, c[2] * s], 0.72, bone);
    }
  };
  const many = (n: number) => Math.round(n * density);

  // Under the coat: dark skin, so nothing shows through.
  tube([0, 0, -THORAX.half[2]], [0, 0, 1], THORAX.half[2] * 2, THORAX.half[0] * 1.72, UMBER, B_THORAX);
  tube([0, HEAD.at[1] * 0, -0.05], [0, 0, 1], 0.09, 0.085, UMBER, B_HEAD);
  RINGS.forEach((r, i) => tube([0, 0, 0.012], [0, 0, -1], RING_LONG + 0.024, r * 1.72, UMBER, B_RING + i));
  // Eyes: dark and wet, small under the fur.
  for (const s of [-1, 1]) tube([s * 0.043, -0.004, 0.0], [s * 0.25, 0, 1], 0.036, 0.04, DARK, B_HEAD, 0.9);
  yield;

  const back = (n: V3): V3 => norm([n[0] * 0.55, n[1] * 0.25, -1]);
  egg(many(1500), THORAX.half, [0, 0, 0], B_THORAX, [0.05, 0.095], 0.0135, back, (n) => {
    // A pale collar in front, ash down the middle with a rusty saddle, cream shoulders.
    const collar = Math.max(0, (n[2] - 0.45) * 3);
    const saddle = Math.max(0, 1 - Math.abs(n[0]) * 2.6) * (n[1] > 0 ? 1 : 0.4) * Math.max(0, 1 - Math.abs(n[2] + 0.15) * 1.7);
    const c = tint(tint(ASH, CREAM, Math.abs(n[0]) * 1.2 + (rng() - 0.5) * 0.5), RUST, saddle * 0.95);
    return tint(tint(c, CREAM, collar), UMBER, n[1] < -0.3 ? 0.55 : 0);
  });
  yield;
  // Long shoulder hair that lies out over the roots of the wings.
  for (let i = 0, n = many(520); i < n; i++) {
    const s = i & 1 ? 1 : -1;
    const z = -0.11 + 0.21 * rng();
    const c = tint(tint(CREAM, ASH, rng() * 0.9), RUST, z < -0.04 ? 0.35 : 0);
    put([s * (0.05 + 0.03 * rng()), 0.05 + 0.035 * rng(), z], norm([s * 0.4, 1, 0]), norm([s * 1, 0.05, -0.55 - 0.7 * rng()]), 0.1 + 0.1 * rng(), 0.0125, 0.12, c, 0.55, B_THORAX);
  }
  yield;
  RINGS.forEach((r, i) => {
    const pale = i % 2 ? 0.1 : 0.25;
    egg(many(330), [r, r * 0.95, RING_LONG * 0.62], [0, 0, -RING_LONG * 0.5], B_RING + i, [0.036, 0.062], 0.0125, back, (n) => {
      // Rusty rings, each with a pale hem behind; ash flanks.
      const hem = Math.max(0, (-n[2] - 0.25) * 2.2);
      const c = tint(tint(RUST, UMBER, 0.35 + 0.35 * rng()), ASH, Math.max(0, Math.abs(n[0]) - 0.45) * 1.6 + pale);
      return tint(c, CREAM, hem * 0.8);
    });
  });
  // The tail's brush.
  for (let i = 0, n = many(90); i < n; i++) {
    const a = rng() * Math.PI * 2;
    const r = 0.035 * Math.sqrt(rng());
    put([Math.cos(a) * r, Math.sin(a) * r, -RING_LONG * 0.8], norm([Math.cos(a), Math.sin(a), -0.4]), norm([Math.cos(a) * 0.35, Math.sin(a) * 0.35, -1]), 0.05 + 0.035 * rng(), 0.012, 0.4, tint(RUST, CREAM, rng() * 0.6), 0.6, B_RING + 4);
  }
  yield;
  egg(many(330), HEAD.half, [0, 0, 0], B_HEAD, [0.03, 0.055], 0.011, (n) => norm([n[0] * 0.8, n[1] * 0.6 + 0.2, -0.5]), (n) => tint(tint(ASH, UMBER, 0.4), CREAM, n[1] > 0.2 ? 0.55 * rng() : 0.1), 0.45);
  yield;

  // Feelers: a stem with barbs to both sides, the longest in the middle: feathers.
  const piece = FEELER.long / FEELER.parts;
  for (const s of [-1, 1]) for (let k = 0; k < FEELER.parts; k++) {
    const bone = B_FEELER + (s < 0 ? 0 : FEELER.parts) + k;
    tube([0, 0, 0], [0, 0, 1], piece * 1.06, 0.0165 - k * 0.0035, tint(BONE, UMBER, 0.35), bone, 0.15);
    const barbs = 9;
    for (let j = 0; j < barbs; j++) for (const w of [-1, 1]) {
      const t = (k + (j + 0.5) / barbs) / FEELER.parts;
      const l = 0.088 * Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.12)) ** 0.75;
      const c = tint(tint(BONE, RUST, 0.25), UMBER, rng() * 0.35);
      put([0, 0, piece * ((j + 0.5) / barbs)], [0, 1, 0], norm([w * 1, 0.12, 0.62]), l, 0.0088, 0.9, c, 0.25, bone);
    }
  }
  yield;
  for (let i = 0; i < 6; i++) {
    const leg = LEGS[legPair(i)];
    const side = legSide(i);
    const parts = [[leg.thigh, 0.037, 26, 0.045], [leg.shin, 0.026, 30, 0.042], [leg.foot, 0.0155, 12, 0.017]] as const;
    parts.forEach(([l, w, hairs, hair], k) => {
      const bone = B_LEG + i * 3 + k;
      tube([0, 0, 0], [0, 0, 1], l, w, tint(UMBER, k === 2 ? DARK : ASH, k === 2 ? 0.3 : 0.25), bone, 0.12);
      for (let h = 0, n = Math.max(4, many(hairs)); h < n; h++) {
        const a = rng() * Math.PI * 2;
        const nrm: V3 = [Math.cos(a), Math.sin(a), 0];
        const c = tint(tint(ASH, UMBER, rng() * 0.7), CREAM, k === 1 && side * nrm[0] > 0 ? 0.45 : 0.1);
        put([nrm[0] * w * 0.34, nrm[1] * w * 0.34, l * rng() * 0.94], nrm, norm([nrm[0] * 0.5, nrm[1] * 0.5, 1]), hair * (0.6 + 0.6 * rng()), 0.0105, 0.3, c, 0.5, bone);
      }
    });
    // Two claws that hook in.
    for (const w of [-1, 1]) put([0, 0, leg.foot * 0.96], [0, -1, 0], norm([w * 0.7, -0.5, 1]), 0.03, 0.009, 0.8, DARK, 0.1, B_LEG + i * 3 + 2);
  }
  return Float32Array.from(out);
}
