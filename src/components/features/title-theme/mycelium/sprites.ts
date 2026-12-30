/**
 * Shelf fungi, torn pieces and spores as small relief pictures (pure): red, green = which way the surface looks,
 * blue = where on its rings (0 at the stem, 1 at the rim), alpha = the thing.
 */
export const TILE = 128;
/** Kinds: shelves first, then torn threads, then dust. */
export const SHELVES = 5;
export const PIECES = 2;
export const KINDS = SHELVES + PIECES + 1;
export const DUST = SHELVES + PIECES;

const wave = (a: number, kind: number) =>
  1 + 0.07 * Math.sin(a * 5 + kind * 2.1) + 0.05 * Math.sin(a * 9 + kind * 4.7) + 0.025 * Math.sin(a * 17 + kind) - 0.1 * Math.abs(Math.sin(a * 1.5 + kind * 1.3));

/** Height of kind at (x, y) in -1..1; the shelf grows from the left edge to the right. Below 0 = nothing there. */
function shelf(kind: number, x: number, y: number): { h: number; ring: number; edge: number } {
  const [px, py] = [x + 0.55, y];
  const a = Math.atan2(py, px);
  const wide = 1.5 + 0.1 * Math.sin(kind * 3);
  const long = 0.92 * wave(a, kind) * Math.cos(Math.min(1.57, Math.abs(a) / wide)) ** 0.34;
  const d = Math.hypot(px, py);
  const ring = d / Math.max(0.05, long);
  const folds = 0.03 * Math.sin(a * (13 + kind) + Math.sin(ring * 7) * 0.8) * ring;
  const bands = 0.016 * Math.sin(ring * 34 + kind + 1.2 * Math.sin(a * 4));
  return { h: 0.5 * Math.sqrt(Math.max(0, 1 - ring ** 3.2)) * (0.35 + 0.65 * ring) + folds + bands, ring, edge: long - d };
}

/** A bit of a thread with a fork. */
function piece(kind: number, x: number, y: number): { h: number; ring: number; edge: number } {
  const lines = kind % 2 ? [[-0.7, 0.1, 0, -0.08, 0.17], [0, -0.08, 0.7, 0.22, 0.12], [0, -0.08, 0.5, -0.5, 0.1]] : [[-0.75, -0.2, -0.1, 0.08, 0.14], [-0.1, 0.08, 0.75, -0.05, 0.13], [-0.1, 0.08, 0.2, 0.55, 0.09]];
  let [near, high] = [9, 0];
  for (const [ax, ay, bx, by, r] of lines) {
    const [ex, ey] = [bx - ax, by - ay];
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
    const d = Math.hypot(x - ax - ex * t, y - ay - ey * t);
    near = Math.min(near, d - r);
    high = Math.max(high, Math.sqrt(Math.max(0, r * r - d * d)));
  }
  return { h: high, ring: 0.3, edge: -near };
}

export function paintSprites(): Uint8Array<ArrayBuffer> {
  const w = TILE * KINDS;
  const data = new Uint8Array(w * TILE * 4);
  const e = 2 / TILE;
  for (let kind = 0; kind < KINDS; kind++) {
    const of = kind < SHELVES ? shelf : piece;
    for (let j = 0; j < TILE; j++) {
      for (let i = 0; i < TILE; i++) {
        const [x, y] = [((i + 0.5) / TILE) * 2 - 1, ((j + 0.5) / TILE) * 2 - 1];
        const o = (j * w + kind * TILE + i) * 4;
        if (kind === DUST) {
          const d = Math.hypot(x, y);
          data.set([128, 128, 0, 255 * Math.max(0, 1 - d) ** 2], o);
          continue;
        }
        const m = of(kind, x, y);
        const cover = Math.min(1, Math.max(0, 0.5 + m.edge * TILE * 0.4));
        if (cover === 0) {
          data.set([128, 128, 255, 0], o);
          continue;
        }
        const [gx, gy] = [(of(kind, x + e, y).h - of(kind, x - e, y).h) / (2 * e), (of(kind, x, y + e).h - of(kind, x, y - e).h) / (2 * e)];
        const long = Math.hypot(gx, gy, 1);
        data.set([127.5 - (127 * gx) / long, 127.5 - (127 * gy) / long, 255 * Math.min(1, m.ring), 255 * cover], o);
      }
    }
  }
  return data;
}
