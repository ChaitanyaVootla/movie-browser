/** The hook the title's gilt line ends in, and the chain of small diamonds. 2D canvas. */
import { createRng, type Point } from "../kit";
import type { HeartScene } from "./layout";

/** The gilt line runs on past the last letter, sweeps up and ends in a small hook: shares of the way from the line's end to the cup. */
function hookPath(c: CanvasRenderingContext2D, s: HeartScene, dy: number): void {
  const { rail, cup } = s;
  const w = cup.x - rail.x;
  const h = rail.y - cup.y;
  const y = rail.y + dy;
  c.beginPath();
  c.moveTo(rail.x - rail.run - 0.5, y);
  c.lineTo(rail.x + w * 0.16, y);
  c.bezierCurveTo(rail.x + w * 0.52, y, rail.x + w * 0.4, y - h * 1.42, rail.x + w * 0.72, y - h * 1.42);
  c.bezierCurveTo(rail.x + w * 0.9, y - h * 1.42, rail.x + w * 0.84, cup.y + dy, cup.x, cup.y + dy);
  c.bezierCurveTo(cup.x + w * 0.1, cup.y + dy, cup.x + w * 0.15, cup.y + dy - h * 0.2, cup.x + w * 0.13, cup.y + dy - h * 0.42);
}
export function paintHook(c: CanvasRenderingContext2D, s: HeartScene): void {
  const { rail, cup } = s;
  const t = rail.h;
  const w = cup.x - rail.x;
  const h = rail.y - cup.y;
  c.lineCap = "round";
  c.lineJoin = "round";
  const stroke = (dy: number, width: number, style: string | CanvasGradient) => {
    hookPath(c, s, dy);
    c.lineWidth = width;
    c.strokeStyle = style;
    c.stroke();
  };
  // A small scroll in the bend, like the ironwork of the grand staircase.
  const scroll = (dy: number, width: number, style: string) => {
    c.beginPath();
    c.moveTo(rail.x + w * 0.2, rail.y + dy);
    c.bezierCurveTo(rail.x + w * 0.62, rail.y + dy, rail.x + w * 0.72, rail.y - h * 0.62 + dy, rail.x + w * 0.52, rail.y - h * 0.6 + dy);
    c.bezierCurveTo(rail.x + w * 0.42, rail.y - h * 0.58 + dy, rail.x + w * 0.46, rail.y - h * 0.3 + dy, rail.x + w * 0.55, rail.y - h * 0.38 + dy);
    c.lineWidth = width;
    c.strokeStyle = style;
    c.stroke();
  };
  const gilt = c.createLinearGradient(rail.x, 0, cup.x + w * 0.15, 0);
  gilt.addColorStop(0, "#a98443");
  gilt.addColorStop(0.45, "#8a6830");
  gilt.addColorStop(0.72, "#a07b3c");
  gilt.addColorStop(1, "#6d5023");
  scroll(0, t * 0.62, "#2b1d0a");
  scroll(-t * 0.05, t * 0.36, "#7a5a28");
  scroll(-t * 0.16, t * 0.12, "rgba(222,190,124,0.6)");
  stroke(t * 0.12, t * 1.06, "#2a1c09");
  stroke(0, t * 0.8, gilt);
  stroke(-t * 0.2, t * 0.2, "rgba(236,208,146,0.72)");
  stroke(t * 0.26, t * 0.2, "rgba(58,38,12,0.7)");
  const bx = cup.x + w * 0.13;
  const by = cup.y - h * 0.46;
  const r = t * 0.92;
  const ball = c.createRadialGradient(bx - r * 0.35, by - r * 0.4, 0, bx, by, r);
  ball.addColorStop(0, "#ead09a");
  ball.addColorStop(0.35, "#a27c3c");
  ball.addColorStop(1, "#2c1e0a");
  c.fillStyle = ball;
  c.beginPath();
  c.arc(bx, by, r, 0, 7);
  c.fill();
  // Worn: the gilt is rubbed through in places.
  const rng = createRng(597);
  c.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 150; i++) {
    c.fillStyle = rng() < 0.6 ? `rgba(24,16,8,${0.12 + rng() * 0.3})` : `rgba(240,214,160,${rng() * 0.25})`;
    const len = t * (0.1 + rng() * 0.6);
    c.fillRect(rail.x + rng() * w * 1.2, cup.y - h * 0.7 + rng() * h * 2, len, Math.max(0.4, t * 0.1));
  }
  c.globalCompositeOperation = "source-over";
}

/** Little diamonds in worn collets, a few turns of each: which one a link shows depends on the light, so the chain glitters as it moves. */
export function beadSprites(r: number, dpr: number): HTMLCanvasElement[] {
  const rng = createRng(1912);
  return Array.from({ length: 7 }, (_, k) => {
    const el = document.createElement("canvas");
    const side = Math.ceil(r * 2.6 * dpr);
    el.width = el.height = side;
    const c = el.getContext("2d");
    if (!c) return el;
    c.scale(dpr, dpr);
    c.translate(r * 1.3, r * 1.3);
    const set = c.createLinearGradient(-r, -r, r, r);
    set.addColorStop(0, "#8d929b");
    set.addColorStop(0.5, "#3c4048");
    set.addColorStop(1, "#16181d");
    c.fillStyle = set;
    c.beginPath();
    c.arc(0, 0, r * 1.12, 0, 7);
    c.fill();
    c.beginPath();
    c.arc(0, 0, r * 0.82, 0, 7);
    c.clip();
    const lit = [0.32, 0.45, 0.26, 0.6, 0.38, 0.85, 0.5][k];
    for (let i = 0; i < 8; i++) {
      const v = Math.min(1, lit * (0.35 + rng() * 1.3));
      const warm = k === 5 && i % 3 === 0;
      c.fillStyle = `rgb(${Math.round(255 * v * (warm ? 1 : 0.84))},${Math.round(255 * v * 0.9)},${Math.round(255 * v * (warm ? 0.78 : 1))})`;
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, r, (i * Math.PI) / 4 + k, ((i + 1) * Math.PI) / 4 + k + 0.05);
      c.fill();
    }
    c.fillStyle = `rgba(235,243,255,${lit})`;
    c.beginPath();
    c.arc(-r * 0.15, -r * 0.18, r * (k === 5 ? 0.42 : 0.24), 0, 7);
    c.fill();
    return el;
  });
}

/** Sets links along a line of points, `gap` px apart, a dark link between each two. */
export function drawChain(c: CanvasRenderingContext2D, pts: readonly Point[], beads: HTMLCanvasElement[], r: number, light: number, skip = 0): void {
  if (pts.length < 2 || !beads.length) return;
  c.strokeStyle = "rgba(88,93,104,0.95)";
  c.lineWidth = Math.max(0.7, r * 0.42);
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  c.stroke();
  const gap = r * 2.55;
  let walk = skip;
  let k = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    while (walk <= len && len > 0) {
      const t = walk / len;
      const turn = Math.atan2(b.y - a.y, b.x - a.x) * 5 + light;
      const pick = Math.abs(Math.floor(((k * 0.618) % 1) * 7 + turn * 2.2)) % beads.length;
      c.drawImage(beads[pick], a.x + (b.x - a.x) * t - r * 1.3, a.y + (b.y - a.y) * t - r * 1.3, r * 2.6, r * 2.6);
      walk += gap;
      k++;
    }
    walk -= len;
  }
}
/** The two strands while it hangs: from the bail up to the hook and down again, bowed a little by the swing. */
export function hangingLoop(cup: Point, bail: Point, width: number, bow: number): Point[] {
  const out: Point[] = [];
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push({ x: bail.x + (cup.x - width - bail.x) * t + bow * Math.sin(Math.PI * t) - width * 0.25 * Math.sin(Math.PI * t), y: bail.y + (cup.y + width * 0.3 - bail.y) * t });
  }
  for (let i = 1; i < 6; i++) {
    const a = Math.PI - (Math.PI * i) / 6;
    out.push({ x: cup.x + Math.cos(a) * width, y: cup.y + width * 0.3 - Math.sin(a) * width * 1.05 });
  }
  for (let i = n; i >= 0; i--) {
    const t = i / n;
    out.push({ x: bail.x + (cup.x + width - bail.x) * t + bow * Math.sin(Math.PI * t) + width * 0.25 * Math.sin(Math.PI * t), y: bail.y + (cup.y + width * 0.3 - bail.y) * t });
  }
  return out;
}
