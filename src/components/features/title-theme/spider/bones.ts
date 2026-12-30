/** The animal's bones for the shader: three rows (axes times size, then place) per bone. */
import { BONE, BONES, JAW_AT, LEG, LEG_COUNT, legBone, PALP_AT, PALP_LENGTHS, palpBone, SEGMENTS } from "./anatomy";
import { bellyOf, chestOf, type Animal } from "./animal";
import { solveLeg } from "./leg";
import { cross, norm, sub, tipped, toWorld, type Axes, type V3 } from "./vec";

export function poseBones(a: Animal, rows: Float32Array): void {
  const chest = chestOf(a);
  const put = (bone: number, at: V3, x: Axes) => {
    const o = bone * 12;
    for (let k = 0; k < 3; k++) {
      rows[o + k * 4] = x.r[k] * a.size;
      rows[o + k * 4 + 1] = x.f[k] * a.size;
      rows[o + k * 4 + 2] = x.u[k] * a.size;
      rows[o + k * 4 + 3] = at[k];
    }
  };
  put(BONE.chest, chest.at, chest.axes);
  const b = bellyOf(a, chest);
  put(BONE.belly, b.at, b.axes);

  const drum = a.drum > 0 ? Math.min(1, a.drum * 4) : 0;
  for (const s of [0, 1]) {
    const side = s ? 1 : -1;
    // The jaws hang down in front, slightly apart; the palps feel before them.
    const jaw = tipped(chest.axes, -1.36, 0, 0);
    put(BONE.jaw + s, toWorld(chest.at, chest.axes, [JAW_AT[0] * side, JAW_AT[1], JAW_AT[2]], a.size), jaw);
    let at = toWorld(chest.at, chest.axes, [PALP_AT[0] * side, PALP_AT[1], PALP_AT[2]], a.size);
    const beat = drum * Math.sin(a.clock * 21 + s * 2.6);
    const walk = a.speed > 1 ? 0.12 * Math.sin(a.phase * 12.6 + s * 3.1) : 0;
    [0.42 + 0.1 * beat, -0.34 + 0.24 * beat + walk, -0.98 + 0.42 * beat + walk].forEach((pitch, k) => {
      const x = tipped(chest.axes, pitch, 0, -side * (0.36 - 0.24 * k));
      put(palpBone(s, k), at, x);
      at = toWorld(at, x, [0, PALP_LENGTHS[k], 0], a.size);
    });
  }
  for (let i = 0; i < LEG_COUNT; i++) {
    const { hip, lengths, lean } = LEG[i];
    const leg = solveLeg(toWorld(chest.at, chest.axes, hip, a.size), a.feet[i].at, chest.axes.u, lengths, a.size, i % 2 ? -lean : lean, chest.axes.f);
    for (let k = 0; k < SEGMENTS; k++) {
      const f = norm(sub(leg.at[k + 1], leg.at[k]), chest.axes.f);
      const r = norm(leg.hinge);
      put(legBone(i, k), leg.at[k], { r, f, u: norm(cross(r, f)) });
    }
  }
}
export const newBones = (): Float32Array => new Float32Array(BONES * 12);
