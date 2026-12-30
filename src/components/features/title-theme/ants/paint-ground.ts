/** Paints what the ants do not move: the root into the nest, and the sugar. */
import { clamp, createRng, lerp, smoothstep } from "../kit";
import { fbm, lit, mix, noise, paintPixels, type Rgb } from "./shade";
import { rootRadius, type RootShape } from "./trail";

const BARK: Rgb = [0.125, 0.074, 0.04];
const DARK: Rgb = [0.03, 0.018, 0.01];

/** The root over the canvas (css px times dpr, origin at the hero's corner). */
export function paintRoot(ctx: CanvasRenderingContext2D, root: RootShape, dpr: number, fadeTop: number): void {
  const pad = root.thick * 2 + 3;
  const xs = root.line.map((p) => p.x);
  const ys = root.line.map((p) => p.y);
  const [x0, y0] = [Math.floor(Math.min(...xs) - pad), Math.floor(Math.max(-pad, Math.min(...ys) - pad))];
  const [w, h] = [Math.ceil(Math.max(...xs) + pad - x0), Math.ceil(Math.max(...ys) + pad - y0)];
  const n = root.line.length - 1;
  hairRoots(ctx, root, dpr, fadeTop, false);
  const img = paintPixels(w, h, dpr, 1, -x0, -y0, (x, y, px) => {
    let [best, u, side, dirX, dirY] = [Infinity, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const [a, b] = [root.line[i], root.line[i + 1]];
      if (Math.abs(a.x - x) > pad + 14 || Math.abs(a.y - y) > pad + 14) continue;
      const [ex, ey] = [b.x - a.x, b.y - a.y];
      const t = clamp(((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey), 0, 1);
      const [dx, dy] = [x - a.x - ex * t, y - a.y - ey * t];
      const d = Math.hypot(dx, dy);
      if (d < best) {
        const len = Math.hypot(ex, ey);
        [best, u, dirX, dirY] = [d, (i + t) / n, ex / len, ey / len];
        side = dx * -dirY + dy * dirX;
      }
    }
    const along = u * 190;
    // Knots and lumps: no root is a pipe.
    const lump = 1 + 0.42 * (fbm(along * 0.075, 3) - 0.5) + 0.3 * smoothstep(0.62, 0.8, noise(along * 0.13, 8));
    const r = rootRadius(root, u) * lump;
    const cover = clamp((r - best) / px + 0.5, 0, 1);
    if (cover <= 0) return null;
    const v = clamp(side / r, -1, 1);
    const z = Math.sqrt(Math.max(0, 1 - v * v));
    // Bark: long soft ridges that wander, a few splits, soil in the hollows.
    const turn = v * 1.5 + 0.5 * noise(along * 0.035, 2);
    const ridge = (w: number) => 0.62 * noise(along * 0.045 + 3, w * 4.2) + 0.38 * noise(along * 0.11, w * 8.5 + 6);
    const e = 0.05;
    const slope = ridge(turn + e) - ridge(turn - e);
    const deep = ridge(turn);
    const split = smoothstep(0.3, 0.16, deep) * smoothstep(0.35, 0.6, noise(along * 0.06, 4));
    const across = v - slope * 1.25;
    const swell = fbm(along * 0.09 + 0.3, 7) - fbm(along * 0.09 - 0.3, 7);
    let color = mix(DARK, BARK, 0.3 + 0.7 * smoothstep(0.22, 0.76, deep));
    color = mix(color, [0.22, 0.15, 0.085], smoothstep(0.6, 0.86, deep) * 0.4 + 0.25 * smoothstep(0.6, 0.8, noise(along * 0.5, v * 6)));
    color = mix(color, [0.075, 0.062, 0.024], smoothstep(0.58, 0.74, fbm(along * 0.05 + 9, v * 1.2)) * 0.5);
    const rgb = lit({ color, n: [-dirY * across - dirX * swell * 2, dirX * across - dirY * swell * 2, z + 0.08], gloss: 0.08, shade: (0.36 + 0.64 * z) * (1 - 0.6 * split) });
    return [...rgb, cover * smoothstep(fadeTop - 46, fadeTop + 26, y) * smoothstep(0, 0.02, u)];
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(img, x0 * dpr, y0 * dpr);
  hairRoots(ctx, root, dpr, fadeTop, true);
}

/** Fine side roots, some behind and some in front. */
function hairRoots(ctx: CanvasRenderingContext2D, root: RootShape, dpr: number, fadeTop: number, front: boolean): void {
  const rng = createRng(front ? 71 : 34);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineCap = "round";
  const n = root.line.length;
  for (let i = 0; i < (front ? 7 : 13); i++) {
    const at = Math.floor(lerp(0.14, 0.7, (i + rng()) / (front ? 7 : 13)) * (n - 1));
    const p = root.line[at];
    let a = 0.5 + rng() * 1.5 + (rng() > 0.72 ? 1.6 : 0);
    const steps = 5 + Math.floor(rng() * 7);
    const reach = root.thick * (0.28 + rng() * 0.36);
    let [x, y] = [p.x, p.y];
    ctx.globalAlpha = smoothstep(fadeTop - 30, fadeTop + 40, y);
    for (let j = 0; j < steps; j++) {
      const [qx, qy] = [x + Math.cos(a) * reach, y + Math.sin(a) * reach];
      const w = root.thick * 0.2 * (1 - j / steps) * (front ? 0.7 : 1) + 0.35;
      const strong = front ? 0.95 : 0.7;
      for (const [dx, width, color] of [[0, w, `rgba(40,28,19,${strong})`], [w * 0.22, w * 0.4, `rgba(150,126,92,${strong * 0.5})`]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x + dx, y - dx);
        ctx.lineTo(qx + dx, qy - dx);
        ctx.stroke();
      }
      [x, y] = [qx, qy];
      a += (rng() - 0.45) * 0.9;
    }
  }
  ctx.globalAlpha = 1;
}

/** A sugar cube, three quarters to us: pressed crystals, knocked corners, light soaking through it. `size` = the length of its edge. */
export function paintCube(size: number, dpr: number, seed: number): HTMLCanvasElement {
  const [cy, sy, cp, sp] = [Math.cos(0.5), Math.sin(0.5), Math.cos(0.36), Math.sin(0.36)];
  /** View space (y down, z to us) into the cube's own. */
  const turn = (x: number, y: number, z: number): Rgb => {
    const [v, w] = [y * cp + z * sp, z * cp - y * sp];
    return [x * cy - w * sy, v, x * sy + w * cy];
  };
  const field = (x: number, y: number, z: number) => {
    const [a, b, c] = turn(x, y, z);
    const grain = noise(a * 13 + c * 9 + seed, b * 13 - c * 7) - 0.5;
    const chip = smoothstep(0.62, 0.9, noise(a * 3.1 + c * 2 + seed, b * 3.1 + c * 1.7)) * 0.05;
    const q = [Math.abs(a) - 0.43 + chip, Math.abs(b) - 0.43 + chip, Math.abs(c) - 0.43 + chip];
    return Math.hypot(...q.map((v) => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - 0.07 + grain * 0.028;
  };
  return paintPixels(size * 1.7, size * 1.7, dpr, size, 0.85, 0.85, (x, y, px) => {
    let z = 0.95;
    let near = Infinity;
    for (let i = 0; i < 34 && z > -0.95; i++) {
      const d = field(x, y, z);
      near = Math.min(near, d);
      if (d < 0.004) break;
      z -= d * 0.85;
    }
    const cover = clamp(1 - (near - 0.004) / px, 0, 1);
    if (cover <= 0) return null;
    const e = 0.02;
    const n: Rgb = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)];
    const sparkle = noise(x * 31 + seed, y * 31) > 0.82 ? 1.1 : 0;
    const color = mix([0.8, 0.76, 0.68], [0.56, 0.49, 0.4], smoothstep(0.35, 0.75, fbm(x * 5 + seed, y * 5)) * 0.6);
    const [r, g, b] = lit({ color, n, gloss: 0.12 + sparkle, bounce: 1, backlight: 0.35 });
    return [Math.max(r, 128), Math.max(g, 118), Math.max(b, 100), cover];
  });
}
