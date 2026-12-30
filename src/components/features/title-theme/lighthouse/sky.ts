import { createRng } from "../kit";

/** Storm cloud lit from inside, painted once small and scaled up; it shows only while lightning burns. The tower stands in front of it. */
export function paintSky(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const [cols, rows] = [150, 96];
  const rng = createRng(1954);
  const grid = Array.from({ length: 64 * 64 }, () => rng());
  const at = (x: number, y: number) => grid[((y & 63) << 6) + (x & 63)];
  const noise = (x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - i, y - j].map((f) => f * f * (3 - 2 * f));
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
  const small = document.createElement("canvas");
  small.width = cols;
  small.height = rows;
  const s = small.getContext("2d");
  if (!s) return;
  const img = s.createImageData(cols, rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const [px, py] = [x / 15, y / 11];
      const warp = noise(px * 0.8 + 9, py * 0.8);
      let n = 0;
      for (let o = 0, a = 0.52, f = 1; o < 5; o++, a *= 0.5, f *= 2.05) n += a * noise(px * f + warp * 1.6, py * f + o * 7);
      const [dx, dy] = [(x / cols - 0.6) / (x / cols > 0.6 ? 0.4 : 0.6), (y / rows - 0.36) / 0.58];
      const glow = Math.max(0, 1 - Math.hypot(dx, dy)) ** 1.25;
      const billow = Math.max(0, Math.min(1, (n - 0.3) * 2.3));
      const v = glow * (0.18 + 0.95 * billow * billow);
      const k = (y * cols + x) * 4;
      img.data[k] = 120 + 90 * v;
      img.data[k + 1] = 150 + 78 * v;
      img.data[k + 2] = 196 + 50 * v;
      img.data[k + 3] = 255 * Math.min(0.9, v);
    }
  }
  s.putImageData(img, 0, 0);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(small, 0, 0, w, h);
}
