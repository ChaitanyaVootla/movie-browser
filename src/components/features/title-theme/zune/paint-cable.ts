/** Draws the cable, its fork and the buds. */
import { createRng, type RopeNode } from "../kit";
import type { Cable } from "./cable";
import { inkCss } from "./motion";

function trace(nodes: RopeNode[], ox: number, oy: number): Path2D {
  const p = new Path2D();
  p.moveTo(nodes[0].x - ox, nodes[0].y - oy);
  for (let i = 1; i < nodes.length - 1; i++) {
    const [a, b] = [nodes[i], nodes[i + 1]];
    p.quadraticCurveTo(a.x - ox, a.y - oy, (a.x + b.x) / 2 - ox, (a.y + b.y) / 2 - oy);
  }
  const e = nodes[nodes.length - 1];
  p.lineTo(e.x - ox, e.y - oy);
  return p;
}

/** One strand: plain rubber gone matt, dark at the edge, a broken shine on the side of the nova. */
function strand(ctx: CanvasRenderingContext2D, path: Path2D, w: number): void {
  const pass = (color: string, width: number, dash: number[], shift = 0, dx = 0, dy = 0) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.lineDashOffset = shift;
    ctx.save();
    ctx.translate(dx, dy);
    ctx.stroke(path);
    ctx.restore();
  };
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  pass("rgba(10,7,16,0.85)", w * 1.18, []);
  pass("rgb(88,70,55)", w * 0.92, []);
  pass("rgba(150,122,94,0.75)", w * 0.46, [], 0, w * 0.12, -w * 0.1);
  ctx.lineCap = "butt";
  pass("rgba(255,214,168,0.6)", w * 0.18, [w * 7, w * 2.6, w * 3, w * 1.4], w * 2, w * 0.24, -w * 0.12);
  pass("rgba(34,24,18,0.3)", w * 0.5, [w * 0.7, w * 9, w * 0.4, w * 5], w * 3, -w * 0.08, 0);
  pass("rgba(92,96,190,0.35)", w * 0.14, [], 0, -w * 0.4, w * 0.08);
  ctx.setLineDash([]);
}

/** A bud, painted once: rubber stem to the left, a cream shell, the dark mesh turned a little to us. `r` = head radius. */
export function paintBud(r: number, dpr: number, seed: number): HTMLCanvasElement {
  const size = Math.ceil(r * 5);
  const c = document.createElement("canvas");
  c.width = c.height = Math.ceil(size * dpr);
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  ctx.scale(dpr, dpr);
  ctx.translate(size / 2, size / 2);
  const stem = ctx.createLinearGradient(0, -r * 0.4, 0, r * 0.4);
  stem.addColorStop(0, "rgb(150,112,82)");
  stem.addColorStop(0.35, "rgb(78,62,56)");
  stem.addColorStop(1, "rgb(16,13,22)");
  ctx.fillStyle = stem;
  ctx.beginPath();
  ctx.roundRect(-r * 1.95, -r * 0.24, r * 1.5, r * 0.48, r * 0.2);
  ctx.fill();
  ctx.fillStyle = "rgba(8,6,12,0.5)";
  for (let i = 0; i < 4; i++) ctx.fillRect(-r * (1.75 - i * 0.22), -r * 0.24, r * 0.07, r * 0.48);
  const shell = ctx.createRadialGradient(r * 0.25, -r * 0.45, r * 0.05, 0, 0, r * 1.15);
  shell.addColorStop(0, "rgb(236,204,166)");
  shell.addColorStop(0.35, "rgb(176,146,116)");
  shell.addColorStop(0.75, "rgb(84,68,70)");
  shell.addColorStop(1, "rgb(28,23,42)");
  ctx.fillStyle = shell;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.92, r, 0.1, 0, 7);
  ctx.fill();
  const mesh = ctx.createRadialGradient(r * 0.5, -r * 0.2, 0, r * 0.4, 0, r * 0.75);
  mesh.addColorStop(0, "rgb(74,64,62)");
  mesh.addColorStop(1, "rgb(13,11,17)");
  ctx.fillStyle = mesh;
  ctx.beginPath();
  ctx.ellipse(r * 0.36, r * 0.04, r * 0.46, r * 0.7, 0.1, 0, 7);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "rgba(190,160,130,0.3)";
  for (let y = -4; y <= 4; y++) for (let x = -3; x <= 3; x++) ctx.fillRect(r * (0.36 + x * 0.15 + (y % 2) * 0.07), r * (y * 0.17), r * 0.06, r * 0.06);
  ctx.restore();
  ctx.strokeStyle = "rgba(226,178,130,0.5)";
  ctx.lineWidth = r * 0.09;
  ctx.beginPath();
  ctx.ellipse(r * 0.36, r * 0.04, r * 0.48, r * 0.72, 0.1, -2.1, 0.7);
  ctx.stroke();
  const rng = createRng(seed);
  ctx.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = rng() > 0.4 ? "rgba(26,18,20,0.28)" : "rgba(255,226,190,0.16)";
    ctx.beginPath();
    ctx.ellipse((rng() - 0.6) * r * 1.6, (rng() - 0.5) * r * 1.8, r * (0.04 + rng() * 0.16), r * (0.02 + rng() * 0.06), rng() * 3, 0, 7);
    ctx.fill();
  }
  return c;
}

export interface CableLook {
  /** Body height, px. */
  h: number;
  buds: [HTMLCanvasElement, HTMLCanvasElement];
  budSize: number;
}

export function paintCable(ctx: CanvasRenderingContext2D, c: Cable, look: CableLook, ox: number, oy: number, pulse: number | null, track: number): void {
  const w = look.h * 0.026;
  const paths = [c.main, ...c.forks].map((n) => trace(n, ox, oy));
  strand(ctx, paths[1], w * 0.72);
  strand(ctx, paths[2], w * 0.72);
  strand(ctx, paths[0], w);
  const [a, b] = [c.main[c.main.length - 2], c.main[c.main.length - 1]];
  ctx.save();
  ctx.translate(b.x - ox, b.y - oy);
  ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  const g = ctx.createLinearGradient(0, -w, 0, w);
  g.addColorStop(0, "rgb(128,94,70)");
  g.addColorStop(0.5, "rgb(44,34,36)");
  g.addColorStop(1, "rgb(12,10,18)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-w * 1.9, -w * 0.85, w * 2.9, w * 1.7, w * 0.6);
  ctx.fill();
  ctx.restore();
  c.forks.forEach((f, i) => {
    const e = f[f.length - 1];
    const d = f[f.length - 3];
    ctx.save();
    ctx.translate(e.x - ox, e.y - oy);
    ctx.rotate(Math.atan2(e.y - d.y, e.x - d.x));
    const s = look.budSize;
    ctx.drawImage(look.buds[i], -s / 2 + s * 0.36, -s / 2, s, s);
    ctx.restore();
  });
  if (pulse !== null) paintPulse(ctx, c, w, ox, oy, pulse, track);
}

/** The beat running down the cable: a short lit stretch with a soft halo, into both buds. */
function paintPulse(ctx: CanvasRenderingContext2D, c: Cable, w: number, ox: number, oy: number, pulse: number, track: number): void {
  const total = c.main.length + c.forks[0].length;
  const at = pulse * (total + 3);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  const run = (nodes: RopeNode[], from: number) => {
    for (let i = 1; i < nodes.length; i++) {
      const k = 1 - Math.abs(at - (from + i)) / 3.4;
      if (k <= 0) continue;
      for (const [width, alpha] of [[w * 3.6, 0.1], [w * 1.7, 0.28], [w * 0.7, 0.95]] as const) {
        ctx.strokeStyle = inkCss(track, alpha * k * k);
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(nodes[i - 1].x - ox, nodes[i - 1].y - oy);
        ctx.lineTo(nodes[i].x - ox, nodes[i].y - oy);
        ctx.stroke();
      }
    }
  };
  run(c.main, 0);
  for (const f of c.forks) run(f, c.main.length);
  ctx.restore();
}
