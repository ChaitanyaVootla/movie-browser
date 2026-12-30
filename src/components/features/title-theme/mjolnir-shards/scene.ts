/** From the pieces' state to draw calls: matrices, boxes, order. Pure. */
import type { PieceDraw } from "./pieces-gl";
import { BODY, HEAD_PIECES, SPLINTERS, type Piece, type Vec3 } from "./pieces";
import { apply, applyT, mul, project, turnMatrix, type Mat3, type View } from "./pose";

export interface PieceState {
  /** 1 = hanging apart, 0 = in its place. */
  e: number;
  /** Extra shift in world units (screen right, up, near). */
  push: Vec3;
  /** Extra turn on top of the hanging one: yaw, pitch, roll. */
  spin: Vec3;
}
export const ALL: readonly Piece[] = [...BODY, ...SPLINTERS];

const FAR: Vec3 = [0, 0, 9];
const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** A piece's middle in world space. */
export function centre(base: Mat3, p: Piece, s: PieceState): Vec3 {
  return add(apply(base, add(p.c, scale(p.off, s.e))), s.push);
}

/** Draw calls, far first. `arc` = the lightning's middle in world space (null = none). */
export function drawList(base: Mat3, view: View, states: readonly PieceState[], arc: { at: Vec3; power: number } | null): PieceDraw[] {
  const out: { z: number; draw: PieceDraw }[] = [];
  ALL.forEach((p, i) => {
    const s = states[i];
    const chip = i >= BODY.length;
    if (chip && s.e < 0.12) return;
    const at = centre(base, p, s);
    const m = mul(base, turnMatrix(add(scale(p.turn, s.e), s.spin)));
    // The shader works in the piece's own turned space, where a hammer point is `q - off` (a splinter is modelled round its own middle).
    const local = applyT(m, at);
    const off: Vec3 = chip ? local : [local[0] - p.c[0], local[1] - p.c[1], local[2] - p.c[2]];
    const c = project(view, at);
    const r = p.r * c.k * (chip ? 1.6 : 1.06);
    const box = [c.x - r, c.y - r, r * 2, r * 2] as const;
    const uniforms = { uRot: m, uOff: off, uSeed: p.r, uArcI: arc ? arc.power : 0, uArcP: arc ? applyT(m, arc.at) : FAR };
    if (i < HEAD_PIECES) out.push({ z: at[2], draw: { kind: "head", box, uniforms: { ...uniforms, uPiece: i } } });
    // The stub of the handle hangs on head piece 0, under it.
    if (i === 0) out.push({ z: at[2] - 0.001, draw: { kind: "grip", box, uniforms: { ...uniforms, uPiece: 0 } } });
    if (i >= HEAD_PIECES) out.push({ z: at[2], draw: { kind: chip ? "splinter" : "grip", box, uniforms: { ...uniforms, uPiece: chip ? p.id : 1 } } });
  });
  return out.sort((a, b) => a.z - b.z).map((o) => o.draw);
}
