/**
 * Drawing the frost's segments, batched: one path per (width, alpha) bucket
 * and pass, so a frame of new ice or a melt redraw is a few dozen strokes.
 *
 * Three passes per segment: a faint cold haze (the glow round each spine), the
 * ice itself (pale blue white), and a thin highlight offset toward the light
 * (Elsa's side, upper right) so each spine reads slightly raised. Butt caps:
 * segments drawn on different frames abut without beading at the joints.
 */

import type { Seg } from "./grow";

export interface DrawOptions {
  dpr: number;
  /** The haze pass (off when the governor asks for less). */
  haze: boolean;
  strength: number;
}

interface Bucket {
  w: number;
  a: number;
  path: Path2D;
}

const HAZE = "150 200 245";
const ICE = "188 222 248";

/** `vis` (optional) scales each segment's alpha (melting); 0 skips it. */
export function drawSegs(
  ctx: CanvasRenderingContext2D,
  segs: readonly Seg[],
  from: number,
  to: number,
  opts: DrawOptions,
  vis?: (s: Seg) => number
): number {
  const buckets = new Map<number, Bucket>();
  let n = 0;
  for (let i = from; i < to; i++) {
    const s = segs[i];
    if (!s) continue;
    const a = s.a * (vis ? vis(s) : 1);
    if (a <= 0.03) continue;
    const wi = Math.max(1, Math.round(s.w * 4));
    const ai = Math.min(10, Math.max(1, Math.round(a * 10)));
    const key = wi * 16 + ai;
    let b = buckets.get(key);
    if (!b) {
      b = { w: wi / 4, a: ai / 10, path: new Path2D() };
      buckets.set(key, b);
    }
    b.path.moveTo(s.x0, s.y0);
    b.path.lineTo(s.x1, s.y1);
    n++;
  }
  if (!n) return 0;
  const k = opts.strength;
  ctx.save();
  ctx.setTransform(opts.dpr, 0, 0, opts.dpr, 0, 0);
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  if (opts.haze) {
    for (const b of buckets.values()) {
      ctx.strokeStyle = `rgb(${HAZE} / ${Math.min(1, 0.06 * b.a * k).toFixed(3)})`;
      ctx.lineWidth = b.w * 3 + 2.4;
      ctx.stroke(b.path);
    }
  }
  for (const b of buckets.values()) {
    ctx.strokeStyle = `rgb(${ICE} / ${Math.min(1, 0.52 * b.a * k).toFixed(3)})`;
    ctx.lineWidth = b.w;
    ctx.stroke(b.path);
  }
  for (const b of buckets.values()) {
    const off = Math.max(0.3, b.w * 0.3);
    ctx.setTransform(opts.dpr, 0, 0, opts.dpr, off * opts.dpr, -off * opts.dpr);
    ctx.strokeStyle = `rgb(255 255 255 / ${Math.min(1, 0.7 * b.a * k).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.3, b.w * 0.4);
    ctx.stroke(b.path);
  }
  ctx.restore();
  return n;
}
