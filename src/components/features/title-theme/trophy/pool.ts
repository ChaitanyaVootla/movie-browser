/** The light of the pool on the wall: a net of bright threads. One tile painted once; the drifting is the stylesheet's. */

/** Pixels of the tile, and how many of them a canvas is wide and high. */
export const TILE = 176;
export const ACROSS = 4;
export const DOWN = 3;

/** Brightness 0..1 at a point of the endless tile (u, v in 0..1), at one moment of the water. */
export function netAt(u: number, v: number, time: number): number {
  const px = ((u * Math.PI * 2) % (Math.PI * 2)) - 250;
  const py = ((v * Math.PI * 2) % (Math.PI * 2)) - 250;
  let [x, y, c] = [px, py, 1];
  for (let n = 1; n <= 4; n++) {
    const t = time * (1 - 3.5 / n);
    const nx = px + Math.cos(t - x) + Math.sin(t + y);
    y = py + Math.sin(t - y) + Math.cos(t + x);
    x = nx;
    c += 1 / Math.hypot(px / (Math.sin(x + t) / 0.005), py / (Math.cos(y + t) / 0.005));
  }
  return Math.min(1, Math.abs(1.17 - (c / 4) ** 1.4) ** 7);
}

export function paintPool(canvas: HTMLCanvasElement, time: number): void {
  const tile = document.createElement("canvas");
  tile.width = tile.height = TILE;
  const t = tile.getContext("2d");
  canvas.width = TILE * ACROSS;
  canvas.height = TILE * DOWN;
  const ctx = canvas.getContext("2d");
  if (!t || !ctx) return;
  const img = t.createImageData(TILE, TILE);
  for (let i = 0; i < TILE * TILE; i++) {
    const b = netAt((i % TILE) / TILE, Math.floor(i / TILE) / TILE, time);
    // Thin threads almost white, the glow round them deep teal.
    img.data.set([40 + 150 * b, 150 + 90 * b, 176 + 74 * b, 255 * Math.min(1, b * 1.25)], i * 4);
  }
  t.putImageData(img, 0, 0);
  const all = ctx.createPattern(tile, "repeat");
  if (!all) return;
  ctx.fillStyle = all;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}
