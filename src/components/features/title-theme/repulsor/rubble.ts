/** Broken concrete where the shield's rim stands: a little grit, a few stones lit from the right. Painted once. */
export interface Stone {
  /** Share of the strip's width, and depth 0 (back) .. 1 (front). */
  x: number;
  z: number;
  r: number;
  /** Corner radii, 7 per stone. */
  cut: number[];
  tone: number;
}
export function makeStones(rng: () => number, n = 58): Stone[] {
  return Array.from({ length: n }, () => {
    const mid = rng() + rng() - 1;
    return { x: 0.5 + mid * 0.47, z: rng(), r: (0.14 + 0.6 * rng() ** 2.6) * (1 - 0.55 * Math.abs(mid)), cut: Array.from({ length: 7 }, () => 0.62 + rng() * 0.5), tone: rng() };
  }).sort((a, b) => a.z - b.z);
}
export function paintRubble(ctx: CanvasRenderingContext2D, w: number, h: number, stones: readonly Stone[], rng: () => number): void {
  const base = h * 0.52;
  // The shadow the shield stands in, long to the left: the light is on the right.
  ctx.save();
  ctx.translate(w * 0.45, base + h * 0.06);
  ctx.scale(w * 0.42, h * 0.2);
  const g = ctx.createRadialGradient(0.1, 0, 0, 0, 0, 1);
  g.addColorStop(0, "rgba(0,0,0,0.85)");
  g.addColorStop(0.6, "rgba(0,0,0,0.4)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
  for (let i = 0; i < 260; i++) {
    const m = rng() + rng() - 1;
    const x = w * (0.5 + m * 0.49);
    const y = base + (rng() - 0.35) * h * 0.34 * (1 - Math.abs(m));
    const v = 34 + rng() * 60 + 40 * (x / w);
    ctx.fillStyle = `rgba(${v | 0},${(v * 0.92) | 0},${(v * 0.8) | 0},${(0.25 + rng() * 0.45) * (1 - Math.abs(m) ** 2)})`;
    const s = 0.5 + rng() * 1.1;
    ctx.fillRect(x, y, s * 1.4, s);
  }
  for (const s of stones) {
    const r = s.r * h * 0.27;
    const x = s.x * w;
    const y = base + (s.z - 0.35) * h * 0.4 - r * 0.45;
    const at = (k: number, q = 1): [number, number] => [x + Math.cos((k / 7) * Math.PI * 2) * r * 1.25 * s.cut[k % 7] * q, y + Math.sin((k / 7) * Math.PI * 2) * r * 0.82 * s.cut[k % 7] * q];
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.beginPath();
    ctx.ellipse(x - r * 0.5, y + r * 0.62, r * 1.5, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Faces from a broken corner, each with its own share of the light.
    const peak: [number, number] = [x + r * (s.tone - 0.4) * 0.5, y - r * 0.24];
    for (let k = 0; k < 7; k++) {
      const [ax, ay] = at(k);
      const [bx, by] = at(k + 1);
      const m = Math.atan2((ay + by) / 2 - y, (ax + bx) / 2 - x);
      const lit = Math.max(0, Math.cos(m + 0.75));
      const v = 15 + 16 * s.tone + 96 * lit ** 1.6 + (rng() - 0.5) * 12;
      ctx.fillStyle = ctx.strokeStyle = `rgb(${v | 0},${(v * 0.86) | 0},${(v * 0.7) | 0})`;
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(...peak);
      ctx.lineTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}
