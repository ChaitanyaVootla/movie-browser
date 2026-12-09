/**
 * The HUD's little read-outs as cached sprites: text shaping is the dearest call
 * in a frame, and the same strings come back again and again (the digits tick at
 * 8 Hz), so each one is set once into a small canvas and blitted after that.
 */

const MAX = 96;

interface TextSprite {
  canvas: HTMLCanvasElement;
  /** CSS px. */
  width: number;
  height: number;
}

const cache = new Map<string, TextSprite>();

export function textSprite(text: string, rgb: string, fontPx: number, dpr: number): TextSprite | null {
  const key = `${text}|${rgb}|${fontPx}|${dpr}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d");
  if (!g) return null;
  const font = `600 ${fontPx}px ui-monospace, "Cascadia Mono", Consolas, monospace`;
  g.font = font;
  const width = Math.ceil(g.measureText(text).width) + 2;
  const height = Math.ceil(fontPx * 1.4);
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.font = font;
  g.textBaseline = "middle";
  g.fillStyle = `rgb(${rgb})`;
  g.fillText(text, 1, height / 2);
  const sprite = { canvas, width, height };
  if (cache.size >= MAX) {
    const first = cache.keys().next().value;
    if (first !== undefined) cache.delete(first);
  }
  cache.set(key, sprite);
  return sprite;
}

/** Draws a cached read-out with its left edge at x, vertically centred on y. */
export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  rgb: string,
  fontPx: number,
  dpr: number,
  x: number,
  y: number,
  alpha: number
): void {
  if (alpha <= 0.01) return;
  const s = textSprite(text, rgb, fontPx, dpr);
  if (!s) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(s.canvas, x, y - s.height / 2, s.width, s.height);
  ctx.globalAlpha = 1;
}
