/**
 * Our own hand lettering for the label: a felt-tip scrawl drawn stroke by
 * stroke (no font), so "Awesome Mix Vol. 1" looks written by a kid in 1988,
 * not typeset. Each glyph is a few polylines in a box whose cap height is 1
 * (baseline y = 0, up is negative), smoothed with Catmull-Rom and wobbled by a
 * seeded jitter so no two letters are the same.
 */

type Pt = readonly [number, number];
interface Glyph {
  adv: number;
  strokes: readonly (readonly Pt[])[];
}

const G: Record<string, Glyph> = {
  A: { adv: 0.74, strokes: [[[0, 0], [0.16, -0.5], [0.33, -1.02], [0.5, -0.5], [0.66, 0.02]], [[0.1, -0.36], [0.35, -0.42], [0.58, -0.4]]] },
  w: { adv: 0.62, strokes: [[[0, -0.56], [0.07, -0.25], [0.13, 0], [0.22, -0.3], [0.29, -0.44], [0.36, -0.22], [0.42, 0], [0.5, -0.3], [0.58, -0.6]]] },
  e: { adv: 0.46, strokes: [[[0.04, -0.27], [0.24, -0.29], [0.38, -0.36], [0.33, -0.52], [0.18, -0.56], [0.05, -0.43], [0.03, -0.2], [0.13, -0.02], [0.3, 0], [0.42, -0.08]]] },
  s: { adv: 0.42, strokes: [[[0.36, -0.5], [0.24, -0.57], [0.09, -0.52], [0.08, -0.38], [0.22, -0.3], [0.34, -0.2], [0.33, -0.06], [0.18, 0.01], [0.02, -0.06]]] },
  o: { adv: 0.5, strokes: [[[0.26, -0.56], [0.1, -0.5], [0.03, -0.3], [0.08, -0.08], [0.22, 0.01], [0.38, -0.06], [0.44, -0.28], [0.38, -0.5], [0.24, -0.57], [0.16, -0.52]]] },
  m: {
    adv: 0.66,
    strokes: [[[0.02, -0.56], [0.03, -0.28], [0.03, 0], [0.04, -0.34], [0.12, -0.52], [0.22, -0.56], [0.29, -0.44], [0.3, -0.2], [0.3, 0], [0.32, -0.36], [0.41, -0.53], [0.52, -0.55], [0.58, -0.4], [0.58, -0.15], [0.6, 0.01]]],
  },
  M: { adv: 0.84, strokes: [[[0.02, 0.02], [0.05, -0.5], [0.08, -1.02], [0.24, -0.6], [0.38, -0.3], [0.52, -0.64], [0.66, -1.0], [0.68, -0.5], [0.7, 0.02]]] },
  i: { adv: 0.22, strokes: [[[0.07, -0.52], [0.07, -0.25], [0.08, 0]], [[0.09, -0.78], [0.1, -0.79]]] },
  x: { adv: 0.5, strokes: [[[0.02, -0.56], [0.2, -0.28], [0.42, 0.02]], [[0.42, -0.58], [0.21, -0.28], [0, 0.02]]] },
  V: { adv: 0.7, strokes: [[[0, -1.0], [0.14, -0.5], [0.3, 0.02], [0.46, -0.5], [0.64, -1.04]]] },
  l: { adv: 0.24, strokes: [[[0.08, -1.04], [0.07, -0.5], [0.07, -0.12], [0.15, 0.01]]] },
  ".": { adv: 0.2, strokes: [[[0.05, -0.02], [0.07, -0.03], [0.07, 0]]] },
  "1": { adv: 0.4, strokes: [[[0.02, -0.74], [0.12, -0.86], [0.22, -1.02], [0.22, -0.5], [0.22, 0.02]]] },
  "2": { adv: 0.54, strokes: [[[0.03, -0.78], [0.18, -1.0], [0.38, -0.98], [0.45, -0.78], [0.34, -0.5], [0.16, -0.24], [0.02, 0.0], [0.26, -0.02], [0.5, 0.0]]] },
  "3": { adv: 0.52, strokes: [[[0.04, -0.88], [0.22, -1.01], [0.42, -0.9], [0.4, -0.66], [0.2, -0.55], [0.42, -0.42], [0.46, -0.18], [0.3, 0.01], [0.04, -0.06]]] },
  " ": { adv: 0.32, strokes: [] },
};

/** A small seeded RNG (mulberry32), so the scrawl is the same on every load. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Width of `text` in cap heights (pure; unknown characters count as a space). */
export function scrawlWidth(text: string): number {
  let w = 0;
  for (const ch of text) w += (G[ch] ?? G[" "]).adv + 0.06;
  return w;
}

function smoothStroke(ctx: CanvasRenderingContext2D, pts: readonly Pt[]): void {
  if (pts.length < 2) return;
  ctx.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 2) {
    ctx.lineTo(pts[1][0], pts[1][1]);
    return;
  }
  // Catmull-Rom through the points, as cubic Béziers.
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    ctx.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) / 6,
      p1[1] + (p2[1] - p0[1]) / 6,
      p2[0] - (p3[0] - p1[0]) / 6,
      p2[1] - (p3[1] - p1[1]) / 6,
      p2[0],
      p2[1]
    );
  }
}

export interface ScrawlStyle {
  /** Cap height, in the context's units. */
  cap: number;
  /** Pen width as a share of the cap height. */
  pen: number;
  color: string;
  /** Forward slant (x shift per unit of height). */
  slant: number;
  seed: number;
}

/** Writes `text` with its baseline starting at (x, y). Returns the x where it ended. */
export function drawScrawl(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, s: ScrawlStyle): number {
  const rnd = seeded(s.seed);
  const j = (k: number) => (rnd() - 0.5) * k;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  let pen = x;
  let base = y;
  for (const ch of text) {
    const g = G[ch] ?? G[" "];
    // Each letter a little different: size, lean, baseline drift.
    const k = s.cap * (1 + j(0.12));
    const lean = s.slant + j(0.08);
    base += j(s.cap * 0.05);
    const pts = g.strokes.map((stroke) =>
      stroke.map(([gx, gy]): Pt => {
        const px = gx + j(0.035) - gy * lean;
        const py = gy + j(0.035);
        return [pen + px * s.cap, base + py * k];
      })
    );
    // Felt tip: one firm pass, then a thinner, lighter pass a hair off (ink pooling and skipping).
    for (let pass = 0; pass < 2; pass++) {
      ctx.globalAlpha = pass === 0 ? 0.92 : 0.35;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.cap * s.pen * (pass === 0 ? 1 : 0.55);
      ctx.beginPath();
      for (const stroke of pts) {
        const off = pass === 0 ? 0 : s.cap * 0.03;
        smoothStroke(
          ctx,
          stroke.map(([px, py]): Pt => [px + off, py - off * 0.6])
        );
      }
      ctx.stroke();
    }
    pen += (g.adv + 0.06 + j(0.05)) * s.cap;
  }
  ctx.restore();
  return pen;
}

/** A quick underline swash from x0 to x1 at y (hand-drawn: a slight arc and a flick). */
export function drawSwash(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, s: ScrawlStyle): void {
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = s.color;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = s.cap * s.pen * 0.8;
  ctx.beginPath();
  smoothStroke(ctx, [
    [x0, y + s.cap * 0.02],
    [x0 + (x1 - x0) * 0.35, y + s.cap * 0.12],
    [x0 + (x1 - x0) * 0.8, y + s.cap * 0.06],
    [x1, y - s.cap * 0.1],
  ]);
  ctx.stroke();
  ctx.restore();
}
