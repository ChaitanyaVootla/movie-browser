/** A building's faces as one sheet that can lean, buckle and sink. Two triangles a cell, 4 floats a corner: x, y, share across, 0. Pure. */
import type { Building } from "./buildings";

export const CORNER = 4;

export function sheet(b: Building): Float32Array {
  const out: number[] = [];
  const [x0, x1] = [b.faces[0].quad[0][0], b.faces[b.faces.length - 1].quad[1][0]];
  for (const f of b.faces) {
    const [tl, tr, br, bl] = f.quad;
    const across = [(tl[0] - x0) / (x1 - x0), (tr[0] - x0) / (x1 - x0)];
    for (let r = 0; r < f.rows; r++) {
      for (let c = 0; c < f.cols; c++) {
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]] as const) {
          const u = (c + i) / f.cols;
          const v = (r + j) / f.rows;
          const [lx, ly] = [tl[0] + (bl[0] - tl[0]) * v, tl[1] + (bl[1] - tl[1]) * v];
          const [rx, ry] = [tr[0] + (br[0] - tr[0]) * v, tr[1] + (br[1] - tr[1]) * v];
          out.push(lx + (rx - lx) * u, ly + (ry - ly) * u, across[0] + (across[1] - across[0]) * u, 0);
        }
      }
    }
  }
  return new Float32Array(out);
}
