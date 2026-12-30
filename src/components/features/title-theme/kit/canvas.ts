/**
 * Canvas sizing for hero props. Paint a prop's parts ONCE into small canvases
 * and move them with CSS transforms (the compositor's work, not the main
 * thread's); repaint only when the size or the pixel ratio changes. Do not
 * animate `filter`, `box-shadow` or a `drop-shadow()` on a moving element: each
 * repaints every frame (joker-card: scroll p95 89.5 ms with a drop-shadow on its
 * turning sides vs 72 ms without). Bake shadows into the sprite instead.
 */

/** The pixel ratio to paint at: 1 from governor level 2, else the device's, capped at `cap` [2]. */
export function propDpr(level: number, cap = 2): number {
  return level >= 2 ? 1 : Math.min(cap, window.devicePixelRatio || 1);
}

export interface CanvasSize {
  /** Backing-store size in device px. */
  width: number;
  height: number;
  /** The ratio actually used (lowered when the backing store would exceed `maxPixels`). */
  dpr: number;
}

/** Pure: the backing store for a canvas of cssW x cssH at `dpr`, capped at `maxPixels` [2.4M]. */
export function canvasSize(cssW: number, cssH: number, dpr: number, maxPixels = 2_400_000): CanvasSize {
  const w = Math.max(1, cssW);
  const h = Math.max(1, cssH);
  let d = Math.max(0.25, dpr);
  if (w * h * d * d > maxPixels) d = Math.max(0.25, Math.sqrt(maxPixels / (w * h)));
  return { width: Math.max(1, Math.round(w * d)), height: Math.max(1, Math.round(h * d)), dpr: d };
}

/**
 * Sizes a canvas for cssW x cssH (backing store + CSS size) and returns its 2D
 * context scaled so drawing is in CSS px. Null without a 2D context.
 */
export function sizeCanvas(
  canvas: HTMLCanvasElement,
  cssW: number,
  cssH: number,
  dpr: number,
  maxPixels?: number
): { ctx: CanvasRenderingContext2D; size: CanvasSize } | null {
  const size = canvasSize(cssW, cssH, dpr, maxPixels);
  if (canvas.width !== size.width) canvas.width = size.width;
  if (canvas.height !== size.height) canvas.height = size.height;
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  return { ctx, size };
}

/**
 * Ends an element that reaches the hero's last row on the same soft edge as the page's picture (`--hero-fx-edge-mask`,
 * DESIGN.md -> Hero fades). Without it our ground, wall or water stops in a hard line beside a picture that fades out.
 * `gap`: how far its lower edge lies above the hero's; one that ends well above the fade is left as it is.
 */
export function endWithHero(el: HTMLElement, heroHeight: number, gap = 0): void {
  const reaches = gap < heroHeight * 0.22;
  const set = (name: string, value: string) => {
    for (const p of ["-webkit-mask-", "mask-"]) {
      if (reaches) el.style.setProperty(p + name, value);
      else el.style.removeProperty(p + name);
    }
  };
  set("image", "var(--hero-fx-edge-mask)");
  set("size", `100% ${heroHeight}px`);
  set("position", `left 0 bottom ${gap === 0 ? 0 : -gap}px`);
  set("repeat", "no-repeat");
}

/**
 * Writes a style property only when its value changed (a frame writes only what
 * moved, so nothing invalidates style needlessly). Keep one per element+property.
 */
export function styleWriter(el: HTMLElement, prop: "transform" | "opacity" | "visibility"): (value: string) => void {
  let last = "";
  return (value: string) => {
    if (value === last) return;
    last = value;
    el.style[prop] = value;
  };
}
