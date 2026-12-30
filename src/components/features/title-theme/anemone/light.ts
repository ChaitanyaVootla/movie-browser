/** Sun shafts for the dark half of the hero, painted once into a small soft canvas and stretched. */
import { createRng } from "../kit";

const [W, H] = [300, 190];

export function paintRays(canvas: HTMLCanvasElement, seed: number): void {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const rng = createRng(seed);
  // The sun stands above the bright patch of the still, up and right of this sheet's middle.
  const [sx, sy] = [W * 1.08, -H * 0.6];
  ctx.filter = "blur(4px)";
  for (let i = 0; i < 13; i++) {
    const a = Math.PI * (0.56 + 0.33 * ((i + rng() * 0.8) / 13));
    const w = 0.008 + 0.028 * rng() * rng();
    const reach = H * (1.45 + 0.6 * rng());
    const g = ctx.createRadialGradient(sx, sy, H * 0.45, sx, sy, reach);
    const s = 0.24 + 0.42 * rng();
    g.addColorStop(0, `rgb(168 246 240 / ${s})`);
    g.addColorStop(0.5, `rgb(84 206 210 / ${s * 0.55})`);
    g.addColorStop(1, "rgb(20 120 140 / 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(a - w) * reach, sy + Math.sin(a - w) * reach);
    ctx.lineTo(sx + Math.cos(a + w) * reach, sy + Math.sin(a + w) * reach);
    ctx.fill();
  }
  ctx.filter = "none";
  // The water itself lights up under them, and the sheet thins out before the fish of the still.
  const glow = ctx.createRadialGradient(W * 0.74, -H * 0.1, 0, W * 0.74, -H * 0.1, H * 1.35);
  glow.addColorStop(0, "rgb(46 178 186 / 0.42)");
  glow.addColorStop(0.55, "rgb(14 112 128 / 0.22)");
  glow.addColorStop(1, "rgb(4 60 76 / 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "destination-in";
  const edge = ctx.createLinearGradient(0, 0, W, 0);
  edge.addColorStop(0, "rgb(0 0 0 / 0.5)");
  edge.addColorStop(0.3, "rgb(0 0 0 / 1)");
  edge.addColorStop(0.72, "rgb(0 0 0 / 0.75)");
  edge.addColorStop(1, "rgb(0 0 0 / 0)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, H);
  const foot = ctx.createLinearGradient(0, 0, 0, H);
  foot.addColorStop(0.5, "rgb(0 0 0 / 1)");
  foot.addColorStop(1, "rgb(0 0 0 / 0)");
  ctx.fillStyle = foot;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "source-over";
}
