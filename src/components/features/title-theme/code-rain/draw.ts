/**
 * Drawing the rain: every lit cell is one rectangle copied out of a baked
 * atlas (no text layout, no gradients, no shadowBlur in the frame loop).
 */

import { cellOf, levelFor, type Atlas } from "./glyphs";
import { bubbleGlow, rippleArrival, tailBrightness, type Layer } from "./rain";

export interface Grid {
  layer: Layer;
  pitchX: number;
  pitchY: number;
  /** Strength per cell (column-major), from `field.ts`. */
  mask: Float32Array;
}

export interface Ripple {
  x: number;
  y: number;
  /** Ms since the click. */
  age: number;
}

export interface DrawState {
  /** Overall alpha (the scroll fade x the layer's own brightness). */
  alpha: number;
  /** Tails stretch while scrolling (1..1.5). */
  stretch: number;
  /** Bullet-time bubble centre (canvas px) and strength 0..1, or null. */
  bubble: { x: number; y: number; k: number } | null;
  ripple: Ripple | null;
  /** Draw heads from the bloom atlas (off in cheap mode). */
  bloom: boolean;
}

const RIPPLE_R = 320;
const RIPPLE_MS = 700;
const FLASH_MS = 80;
/** The ring over the dark code lingers a little longer, so it reads as a ring. */
const RING_FLASH_MS = 140;
const SHIFT_MS = 320;
const SHIFT_PX = 4;

/** Ripple effect on a cell at (x, y): [sideways shift px, flash 0..1]. */
export function rippleAt(r: Ripple | null, x: number, y: number, flashMs = FLASH_MS): [number, number] {
  if (!r) return [0, 0];
  const dx = x - r.x;
  const d = Math.hypot(dx, y - r.y);
  const arrival = rippleArrival(d, RIPPLE_R, RIPPLE_MS);
  if (!Number.isFinite(arrival)) return [0, 0];
  const since = r.age - arrival;
  if (since < 0 || since > SHIFT_MS) return [0, 0];
  const fall = 1 - d / RIPPLE_R;
  const u = since / SHIFT_MS;
  const shift = (dx >= 0 ? 1 : -1) * SHIFT_PX * (0.4 + 0.6 * fall) * (1 - u) * (1 - u);
  const flash = since < flashMs ? (0.35 + 0.65 * fall) * (1 - since / flashMs) : 0;
  return [shift, flash];
}

function drawCell(
  ctx: CanvasRenderingContext2D,
  atlas: Atlas,
  glyph: number,
  level: number,
  cx: number,
  cy: number,
  scale: number
) {
  const [sx, sy] = cellOf(atlas, glyph, level);
  const w = atlas.drawW * scale;
  const h = atlas.drawH * scale;
  ctx.drawImage(atlas.image, sx, sy, atlas.cellW, atlas.cellH, cx - w / 2, cy - h / 2, w, h);
}

/**
 * One grid's streams. `body` holds the ramp (level 0 = white), `head` the
 * bloomed head glyphs (level 0 white bloom, level 1 mint bloom). `glyphScale`
 * scales the atlas cells (the far layer reuses smaller atlases at 1).
 * Returns the number of cells drawn.
 */
export function drawGrid(
  ctx: CanvasRenderingContext2D,
  grid: Grid,
  body: Atlas,
  head: Atlas | null,
  st: DrawState,
  glyphScale = 1
): number {
  const { layer, pitchX, pitchY, mask } = grid;
  const rows = layer.rows;
  let drawn = 0;
  for (const s of layer.streams) {
    const tail = Math.round(s.tail * st.stretch);
    const cx0 = (s.col + 0.5) * pitchX;
    for (let d = 0; d <= tail; d++) {
      const row = s.head - d;
      if (row < 0) break;
      if (row >= rows || row > s.end) continue;
      const m = mask[s.col * rows + row] ?? 0;
      if (m < 0.01) continue;
      const cy = (row + 0.5) * pitchY;
      let b = tailBrightness(d, tail, s.bright);
      if (b <= 0) continue;
      if (st.bubble) {
        const g = bubbleGlow(Math.hypot(cx0 - st.bubble.x, cy - st.bubble.y)) * st.bubble.k;
        if (g > 0 && b < 0.93) b += (0.93 - b) * g * 0.85;
      }
      const [shift, flash] = rippleAt(st.ripple, cx0, cy);
      if (flash > 0) b += (1 - b) * flash;
      const alpha = (b < 0.18 ? b / 0.18 : 1) * m * st.alpha;
      // Below ~3% a glyph is invisible on the dark ground: not worth a copy.
      if (alpha < 0.03) continue;
      ctx.globalAlpha = alpha;
      const g = layer.glyphs[s.col * rows + row] ?? 0;
      if (d === 0 && head && st.bloom) {
        drawCell(ctx, head, g, 0, cx0 + shift, cy, glyphScale);
      } else if (d <= 4 && s.bright && head && st.bloom) {
        drawCell(ctx, head, g, 1, cx0 + shift, cy, glyphScale);
      } else {
        drawCell(ctx, body, g, levelFor(b, body.levels), cx0 + shift, cy, glyphScale);
      }
      drawn += 1;
    }
  }
  return drawn;
}

/**
 * The ripple ring over the dark code: cells it is crossing that no stream
 * lights flash dimly, so the ring reads across the whole rain field.
 */
export function drawRippleRing(ctx: CanvasRenderingContext2D, grid: Grid, body: Atlas, st: DrawState): number {
  const r = st.ripple;
  if (!r) return 0;
  const { layer, pitchX, pitchY, mask } = grid;
  const rows = layer.rows;
  const reach = RIPPLE_R + pitchX;
  const c0 = Math.max(0, Math.floor((r.x - reach) / pitchX));
  const c1 = Math.min(layer.cols - 1, Math.ceil((r.x + reach) / pitchX));
  const r0 = Math.max(0, Math.floor((r.y - reach) / pitchY));
  const r1 = Math.min(rows - 1, Math.ceil((r.y + reach) / pitchY));
  let drawn = 0;
  for (let c = c0; c <= c1; c++) {
    const cx = (c + 0.5) * pitchX;
    for (let row = r0; row <= r1; row++) {
      const m = mask[c * rows + row] ?? 0;
      if (m < 0.05) continue;
      const cy = (row + 0.5) * pitchY;
      const [shift, flash] = rippleAt(r, cx, cy, RING_FLASH_MS);
      if (flash <= 0.02) continue;
      ctx.globalAlpha = Math.min(1, flash * 1.4) * m * st.alpha * 0.9;
      // White at the ring's front, mint as it passes.
      const level = flash > 0.55 ? 0 : flash > 0.3 ? 1 : 3;
      drawCell(ctx, body, layer.glyphs[c * rows + row] ?? 0, level, cx + shift, cy, 1);
      drawn += 1;
    }
  }
  return drawn;
}

/**
 * Inside the bullet-time bubble the dark code shows faintly too: time held
 * still lets you see the field the streams write on.
 */
export function drawBubbleField(ctx: CanvasRenderingContext2D, grid: Grid, body: Atlas, st: DrawState): number {
  const b = st.bubble;
  if (!b || b.k < 0.02) return 0;
  const { layer, pitchX, pitchY, mask } = grid;
  const rows = layer.rows;
  const reach = 220;
  const c0 = Math.max(0, Math.floor((b.x - reach) / pitchX));
  const c1 = Math.min(layer.cols - 1, Math.ceil((b.x + reach) / pitchX));
  const r0 = Math.max(0, Math.floor((b.y - reach) / pitchY));
  const r1 = Math.min(rows - 1, Math.ceil((b.y + reach) / pitchY));
  const level = Math.max(0, body.levels - 3);
  let drawn = 0;
  for (let c = c0; c <= c1; c++) {
    const cx = (c + 0.5) * pitchX;
    for (let row = r0; row <= r1; row++) {
      // Glimpses, not a wall: about 40% of the field, fixed per cell (no flicker).
      if ((c * 7 + row * 13) % 5 >= 2) continue;
      const m = mask[c * rows + row] ?? 0;
      if (m < 0.05) continue;
      const cy = (row + 0.5) * pitchY;
      const g = bubbleGlow(Math.hypot(cx - b.x, cy - b.y)) * b.k;
      if (g < 0.15) continue;
      ctx.globalAlpha = g * m * st.alpha * 0.4;
      drawCell(ctx, body, layer.glyphs[c * rows + row] ?? 0, level, cx, cy, 1);
      drawn += 1;
    }
  }
  return drawn;
}
