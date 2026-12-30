/** Silver tape and a sticking plaster with unicorns, painted once for each strip. */
import { createRng } from "../kit";

const sheet = (w: number, h: number, dpr: number) => {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil(h * dpr);
  const ctx = c.getContext("2d");
  ctx?.scale(dpr, dpr);
  return ctx && { c, ctx };
};

/** Torn across: a ragged end with a few threads. */
function tornPath(ctx: CanvasRenderingContext2D, l: number, w: number, rng: () => number): void {
  const n = 9;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) ctx.lineTo(1.5 + rng() * w * 0.13 + (i % 2) * w * 0.05, (w * i) / n);
  for (let i = n; i >= 0; i--) ctx.lineTo(l - 1.5 - rng() * w * 0.13 - (i % 2) * w * 0.05, (w * i) / n);
  ctx.closePath();
}

export function paintTape(l: number, w: number, dpr: number, seed: number): HTMLCanvasElement | null {
  const s = sheet(l, w, dpr);
  if (!s) return null;
  const { c, ctx } = s;
  const rng = createRng(1 + Math.floor(seed * 1e6));
  ctx.save();
  tornPath(ctx, l, w, rng);
  ctx.clip();
  const across = ctx.createLinearGradient(0, 0, w * 0.35, w);
  across.addColorStop(0, "#d5dcde");
  across.addColorStop(0.28, "#aab3b7");
  across.addColorStop(0.55, "#8a9499");
  across.addColorStop(1, "#5d676c");
  ctx.fillStyle = across;
  ctx.fillRect(0, 0, l, w);
  // It lies uneven, so the light comes and goes along it.
  for (let i = 0; i < 7; i++) {
    const x = rng() * l;
    const r = l * (0.05 + rng() * 0.09);
    const g = ctx.createLinearGradient(x - r, 0, x + r, w * 0.4);
    const light = rng() > 0.45;
    const tone = light ? "236,246,248" : "38,46,52";
    g.addColorStop(0, `rgba(${tone},0)`);
    g.addColorStop(0.5, `rgba(${tone},${light ? 0.42 : 0.3})`);
    g.addColorStop(1, `rgba(${tone},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, l, w);
  }
  // The cloth in it.
  const step = Math.max(1.4, w / 15);
  ctx.lineWidth = 0.45;
  ctx.strokeStyle = "rgba(30,40,46,.24)";
  ctx.beginPath();
  for (let y = step; y < w; y += step) ctx.rect(0, y, l, 0.01);
  for (let x = step; x < l; x += step * 1.15) ctx.rect(x, 0, 0.01, w);
  ctx.stroke();
  // Wrinkles: a dark fold with a bright lip.
  for (let i = 0; i < 4; i++) {
    const x = l * (0.14 + 0.72 * rng());
    const lean = (rng() - 0.5) * w * 0.7;
    const y0 = rng() > 0.5 ? 0 : w * 0.45;
    const y1 = y0 + w * (0.45 + rng() * 0.3);
    for (const [d, col, lw] of [[0, "rgba(24,32,38,.5)", 0.9], [0.95, "rgba(244,252,255,.7)", 0.7]] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x + d, y0);
      ctx.quadraticCurveTo(x + d + lean * 0.2, (y0 + y1) / 2, x + d + lean, y1);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = "rgba(250,255,255,.75)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 0.6);
  ctx.lineTo(l, 0.6);
  ctx.stroke();
  ctx.strokeStyle = "rgba(14,20,24,.55)";
  ctx.beginPath();
  ctx.moveTo(0, w - 0.5);
  ctx.lineTo(l, w - 0.5);
  ctx.stroke();
  ctx.restore();
  return c;
}

/** A unicorn's head, about one unit high, looking left. */
function unicorn(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(r, r);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.moveTo(0.42, 0.55);
  ctx.quadraticCurveTo(0.5, -0.2, 0.12, -0.36);
  ctx.lineTo(0.1, -0.56);
  ctx.lineTo(-0.06, -0.36);
  ctx.quadraticCurveTo(-0.24, -0.2, -0.5, 0.1);
  ctx.quadraticCurveTo(-0.56, 0.3, -0.36, 0.3);
  ctx.quadraticCurveTo(-0.16, 0.24, -0.04, 0.16);
  ctx.quadraticCurveTo(-0.02, 0.36, -0.14, 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffd34d";
  ctx.beginPath();
  ctx.moveTo(-0.14, -0.3);
  ctx.lineTo(-0.46, -0.86);
  ctx.lineTo(-0.02, -0.4);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 0.17;
  ctx.lineCap = "round";
  ["#7a5cff", "#38c6e8"].forEach((col, i) => {
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.moveTo(0.16 + i * 0.13, -0.34 + i * 0.1);
    ctx.quadraticCurveTo(0.54 + i * 0.1, -0.06, 0.42 + i * 0.13, 0.46);
    ctx.stroke();
  });
  ctx.fillStyle = "#31203c";
  ctx.beginPath();
  ctx.arc(-0.14, -0.04, 0.075, 0, 7);
  ctx.fill();
  ctx.restore();
}

export function paintPlaster(l: number, w: number, dpr: number): HTMLCanvasElement | null {
  const s = sheet(l, w, dpr);
  if (!s) return null;
  const { c, ctx } = s;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, l - 1, w - 1, w * 0.48);
  ctx.clip();
  const g = ctx.createLinearGradient(0, 0, w * 0.3, w);
  g.addColorStop(0, "#ff9ac8");
  g.addColorStop(0.5, "#f56aa9");
  g.addColorStop(1, "#c23a7c");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, l, w);
  // The pad under the middle, and the holes that let it breathe.
  const pad = l * 0.17;
  ctx.fillStyle = "rgba(120,20,70,.26)";
  ctx.fillRect(l / 2 - pad - 1, 0, 1, w);
  ctx.fillRect(l / 2 + pad, 0, 1, w);
  ctx.fillStyle = "rgba(255,226,240,.34)";
  ctx.fillRect(l / 2 - pad, 0, pad * 2, w);
  ctx.fillStyle = "rgba(110,16,62,.4)";
  const dot = Math.max(0.45, w * 0.026);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      ctx.beginPath();
      ctx.arc(l / 2 + side * (pad + l * 0.05 + i * l * 0.028), w * (0.3 + j * 0.2), dot, 0, 7);
      ctx.fill();
    }
  }
  unicorn(ctx, l * 0.5, w * 0.56, w * 0.6, -0.06);
  unicorn(ctx, l * 0.14, w * 0.55, w * 0.44, 0.24);
  unicorn(ctx, l * 0.88, w * 0.52, w * 0.44, -0.3);
  ctx.fillStyle = "rgba(255,255,255,.4)";
  ctx.fillRect(w * 0.4, 1.2, l - w * 0.8, 0.9);
  ctx.restore();
  return c;
}
