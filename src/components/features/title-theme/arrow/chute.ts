/** Far off between the trees: a silver parachute with a sponsor's gift under it. */
type Ctx = CanvasRenderingContext2D;

/** The canvas's size for a canopy `size` px wide. */
export const chuteBox = (size: number) => ({ width: size * 1.3, height: size * 1.75 });

export function paintChute(c: Ctx, size: number): void {
  const { width: w } = chuteBox(size);
  const x = w / 2;
  const R = size / 2;
  const rim = size * 0.56;
  const tin = { x, y: size * 1.42 };
  // Lines first: they run into the canopy.
  c.lineWidth = Math.max(0.35, size * 0.016);
  c.strokeStyle = "rgba(206,214,216,0.5)";
  for (let i = 0; i <= 6; i++) {
    const t = (i / 6) * 2 - 1;
    c.beginPath();
    c.moveTo(x + t * R * 0.97, rim + Math.cos(t * 1.4) * size * 0.05);
    c.lineTo(tin.x, tin.y);
    c.stroke();
  }
  // The canopy, gore by gore: thin silver cloth, lit from the upper left, light coming through at the rim.
  const gores = 8;
  const at = (t: number, h: number) => ({ x: x + Math.sin(t * 1.45) * R * Math.sin(Math.acos(Math.max(-1, Math.min(1, h * 2 - 1))) / 2 + 0) * 1.005, y: rim - h * size * 0.48 });
  for (let i = 0; i < gores; i++) {
    const t0 = (i / gores) * 2 - 1;
    const t1 = ((i + 1) / gores) * 2 - 1;
    const mid = (t0 + t1) / 2;
    const lit = 0.56 + 0.56 * Math.max(0, Math.cos(mid * 1.5 + 0.75)) + (i % 2 ? 0.06 : -0.04);
    const g = c.createLinearGradient(0, size * 0.06, 0, rim + size * 0.05);
    const tone = (k: number) => `rgb(${Math.round(204 * k * lit)},${Math.round(212 * k * lit)},${Math.round(212 * k * lit)})`;
    g.addColorStop(0, tone(1.18));
    g.addColorStop(0.55, tone(0.82));
    g.addColorStop(1, tone(1.0));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x, size * 0.07);
    for (let k = 9; k >= 0; k--) {
      const p = at(t0, k / 10);
      c.lineTo(p.x, p.y);
    }
    const a = at(t0, 0);
    const b = at(t1, 0);
    c.quadraticCurveTo((a.x + b.x) / 2, rim + size * 0.075, b.x, b.y);
    for (let k = 1; k <= 9; k++) {
      const p = at(t1, k / 10);
      c.lineTo(p.x, p.y);
    }
    c.fill();
    c.strokeStyle = "rgba(40,48,50,0.4)";
    c.lineWidth = Math.max(0.3, size * 0.013);
    c.stroke();
  }
  // The tin.
  const r = size * 0.085;
  const g = c.createLinearGradient(tin.x - r, 0, tin.x + r, 0);
  g.addColorStop(0, "#c4cccd");
  g.addColorStop(0.35, "#eef2f1");
  g.addColorStop(1, "#4c5557");
  c.fillStyle = g;
  c.beginPath();
  c.roundRect(tin.x - r, tin.y - r * 0.4, r * 2, r * 3, r * 0.7);
  c.fill();
}

/** Its way down: slow, swaying, turned by the wind, lost in the leaves at the end. For `Element.animate`. */
export function chuteFlight(from: number, to: number, size: number, side: number): Keyframe[] {
  const n = 40;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const sway = Math.sin(t * Math.PI * 7) * (1 - 0.3 * t);
    const x = side * size * (2.6 * t - 0.6) + sway * size * 0.34;
    const y = from + (to - from) * t + Math.abs(Math.cos(t * Math.PI * 7)) * size * 0.1;
    const turn = Math.cos(t * Math.PI * 7) * 0.13;
    return { offset: t, transform: `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${turn.toFixed(3)}rad)`, opacity: String(Math.min(1, t * 12, (1 - t) * 7) * 0.78) };
  });
}
