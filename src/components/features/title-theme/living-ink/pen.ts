/** What is in the air this frame: strands (tapered capsules) and drops, as instance data for the GPU. */
export const SEG = 6;
export const BEAD = 6;
export const MAX_SEGS = 760;
export const MAX_BEADS = 300;

export interface Pen {
  segs: Float32Array;
  beads: Float32Array;
  segCount: number;
  beadCount: number;
  clear: () => void;
  seg: (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) => void;
  /** A drop flying along (vx, vy); `stretch` 1 = round. */
  bead: (x: number, y: number, r: number, vx?: number, vy?: number, stretch?: number) => void;
}

export function createPen(): Pen {
  const segs = new Float32Array(MAX_SEGS * SEG);
  const beads = new Float32Array(MAX_BEADS * BEAD);
  const pen: Pen = {
    segs,
    beads,
    segCount: 0,
    beadCount: 0,
    clear() {
      pen.segCount = 0;
      pen.beadCount = 0;
    },
    seg(x0, y0, r0, x1, y1, r1) {
      if (pen.segCount >= MAX_SEGS || (r0 < 0.25 && r1 < 0.25)) return;
      const i = pen.segCount++ * SEG;
      segs[i] = x0;
      segs[i + 1] = y0;
      segs[i + 2] = r0;
      segs[i + 3] = x1;
      segs[i + 4] = y1;
      segs[i + 5] = r1;
    },
    bead(x, y, r, vx = 0, vy = 1, stretch = 1) {
      if (pen.beadCount >= MAX_BEADS || r < 0.25) return;
      const i = pen.beadCount++ * BEAD;
      const v = Math.hypot(vx, vy) || 1;
      beads[i] = x;
      beads[i + 1] = y;
      beads[i + 2] = r;
      beads[i + 3] = vx / v;
      beads[i + 4] = vy / v;
      beads[i + 5] = stretch;
    },
  };
  return pen;
}
