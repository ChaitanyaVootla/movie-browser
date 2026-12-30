import { createRng, smoothstep } from "../kit";

/** One thin sheet of coloured smoke, painted once at a low resolution; the browser drifts it. */
export function paintSmoke(canvas: HTMLCanvasElement, seed: number, rgb: readonly [number, number, number]): void {
  const [w, h] = [200, 84];
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d");
  if (!c) return;
  const rng = createRng(seed);
  const N = 64;
  const grid = Float32Array.from({ length: N * N }, () => rng());
  const at = (x: number, y: number) => {
    const [ix, iy] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [smoothstep(0, 1, x - ix), smoothstep(0, 1, y - iy)];
    const g = (i: number, j: number) => grid[((j % N) + N) % N * N + (((i % N) + N) % N)];
    return (g(ix, iy) * (1 - fx) + g(ix + 1, iy) * fx) * (1 - fy) + (g(ix, iy + 1) * (1 - fx) + g(ix + 1, iy + 1) * fx) * fy;
  };
  const fbm = (x: number, y: number) => at(x, y) * 0.55 + at(x * 2.1 + 9, y * 2.1 + 3) * 0.29 + at(x * 4.3 + 5, y * 4.3 + 17) * 0.16;
  const img = c.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [u, v] = [x / w, y / h];
      // Curls: each step looks up the next one a little aside, more so the higher it rose.
      const rise = 1 - v;
      const [px, py] = [u * 3.4 + rise * 0.9, v * 2.2];
      const [qx, qy] = [fbm(px + 3, py + 11) - 0.5, fbm(px + 27, py + 5) - 0.5];
      const n = fbm(px + qx * (1.1 + rise * 1.5), py * 1.1 + qy * 1.6 + 7);
      const thin = fbm(px * 2.6 + qx * 5 + 40, py * 0.9 + qy * 5); // drawn out where it climbs
      const body = smoothstep(0.3, 0.8, n);
      const edge = smoothstep(0, 0.34, u) * smoothstep(1, 0.62, u) * smoothstep(0, 0.55, v) * smoothstep(1, 0.4, v);
      const a = edge * body * (0.68 + 0.32 * smoothstep(0.3, 0.7, thin));
      img.data.set([...rgb, Math.round(a * 255)], (y * w + x) * 4);
    }
  c.putImageData(img, 0, 0);
}
