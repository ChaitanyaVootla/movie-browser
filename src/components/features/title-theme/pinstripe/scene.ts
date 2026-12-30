/** What a frame shows: the play fills it, the renderer draws it. No GL and no DOM in here. */

/** Floats of one strand (a stitch or a bit of loose thread), one pull and one chalk line. */
export const STRAND = 11;
export const PULL = 8;
export const LINE = 6;
export const MOST = { strands: 420, pulls: 260, lines: 420 } as const;

export interface Rod {
  /** The eye (or the pin's head) and the point. */
  ax: number;
  ay: number;
  bx: number;
  by: number;
  radius: number;
  pin: boolean;
  there: number;
  /** Over the cloth for `over` px, then under it until `step`, beginning at `from`; `through` false = it lies free. */
  over: number;
  step: number;
  from: number;
  through: boolean;
  /** Only between these the cloth can hide it. */
  inFrom: number;
  inTo: number;
  lift: number;
}
export interface Slug {
  x: number;
  y: number;
  radius: number;
  there: number;
  flat: number;
  high: number;
  /** Column-major turn from the page to the shot. */
  turn: readonly number[];
}
export interface Picture {
  strands: Float32Array;
  strandCount: number;
  /** Something of the strands is new. */
  spun: boolean;
  pulls: Float32Array;
  pullCount: number;
  lines: Float32Array;
  lineCount: number;
  /** Something of the pulls or the chalk is new. */
  soft: boolean;
  rods: Rod[];
  slugs: Slug[];
  piece: { x: number; y: number; angle: number; size: number; there: number; high: number } | null;
  marks: readonly { x: number; y: number; radius: number; fresh: number }[];
  dents: readonly { x: number; y: number; reach: number; deep: number }[];
  /** Height of the moving cloth, one number a cell of `cell` px. */
  wave: { data: Float32Array; w: number; h: number; cell: number; fresh: boolean };
}
export function emptyPicture(w: number, h: number): Picture {
  return {
    strands: new Float32Array(MOST.strands * STRAND),
    strandCount: 0,
    spun: true,
    pulls: new Float32Array(MOST.pulls * PULL),
    pullCount: 0,
    lines: new Float32Array(MOST.lines * LINE),
    lineCount: 0,
    soft: true,
    rods: [],
    slugs: [],
    piece: null,
    marks: [],
    dents: [],
    wave: { data: new Float32Array(0), w, h, cell: 1, fresh: true },
  };
}
