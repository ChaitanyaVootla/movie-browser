/** The letters, rules and small words as the stage wants them. Pure. */
import { groundAt } from "./flat";
import { poseOf, type Letter } from "./letters";
import type { Logo } from "./logo";
import { PAD } from "./pieces";
import type { Rod } from "./rods";
import type { Scene } from "./scene";
import { SLAB } from "./stage";

export function writeSlabs(out: Float32Array, logo: Logo, s: Scene, letters: readonly Letter[], rods: readonly Rod[], held: number, tired: number, clock: number): number {
  const k = s.ink.width / logo.w;
  const pad = PAD * k;
  const put = (i: number, at: readonly [number, number, number, number], turn: readonly [number, number, number], ground: number, wet: number, behind: number) => {
    const c = logo.atlas.cells[i];
    out.set([at[0], at[1], at[2] + pad, at[3] + pad, c[0], c[1], c[2], c[3], turn[0], turn[1], turn[2], 15 * s.unit, ground, wet, behind, 1], i * SLAB);
  };
  letters.forEach((l, i) => {
    const q = poseOf(l, clock, s.unit, i === held ? tired : 0);
    const x = l.hx + q.x;
    put(i, [x, l.hy + q.y, l.hw, l.hh], [q.yaw, q.pitch, q.roll], l.y < -0.5 || l.x ? groundAt(s.flat, x) + 0.5 : s.flat.base + 1, l.wet, s.hide && x + l.hw > s.flat.to ? 1 : 0);
  });
  rods.forEach((r, j) => {
    const p = logo.pieces[letters.length + j];
    if (!p) return;
    const wide = r.right - r.left;
    put(letters.length + j, [(r.left + r.right) / 2, s.ink.top + ((p.top + p.bottom) / 2) * k - (r.a + r.b) / 2, wide / 2, ((p.bottom - p.top) / 2) * k], [0, 0, Math.atan2(r.a - r.b, wide)], s.flat.base + 1, 0, 0);
  });
  return Math.min(logo.pieces.length, letters.length + rods.length);
}
