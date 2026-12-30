/** Four small pillow feathers, painted once: a curved shaft, soft barbs, down at the root. */
import { createRng } from "../kit";

const W = 192, H = 96;
/** The four of them under each other, W x 4H, premultiplied white. */
export function paintPlumes(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H * 4;
  const g = c.getContext("2d");
  if (!g) return c;
  const rng = createRng(77);
  g.lineCap = "round";
  for (let k = 0; k < 4; k++) {
    const mid = H * (k + 0.5), arch = (k % 2 ? 1 : -1) * (5 + 5 * rng()), long = 0.84 + 0.14 * rng(), full = 27 + 7 * rng();
    const spine = (u: number) => ({ x: 14 + u * (W - 34) * long, y: mid + arch * Math.sin(u * Math.PI) - arch * 0.6 });
    const inside = (y: number) => Math.min(H * (k + 1) - 2, Math.max(H * k + 2, y));
    /** One barb: from the shaft out and toward the tip, its end curling its own way. */
    const barb = (u: number, side: number, w: number, sweep: number, curl: number) => {
      const p = spine(u);
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.bezierCurveTo(p.x + sweep * 0.3, p.y + side * w * 0.45, p.x + sweep * 0.75, inside(p.y + side * w * 0.85), Math.min(W - 2, p.x + sweep + curl), inside(p.y + side * w));
      g.stroke();
    };
    const width = (u: number) => full * Math.min(1, 0.55 + u * 1.2) * Math.max(0, 1 - u ** 2.6) ** 0.6;
    // A soft closed vane first, then the barbs over it; the edge is their loose ends.
    g.filter = "blur(1.6px)";
    for (const side of [-1, 1]) {
      g.fillStyle = side > 0 ? "rgba(252,252,250,.86)" : "rgba(232,235,238,.86)";
      g.beginPath();
      for (let i = 0; i <= 30; i++) {
        const u = 0.16 + (i / 30) * 0.8, p = spine(u);
        g.lineTo(p.x, p.y);
      }
      for (let i = 30; i >= 0; i--) {
        const u = 0.16 + (i / 30) * 0.8, p = spine(u);
        g.lineTo(Math.min(W - 3, p.x + 13), inside(p.y + side * width(u) * 0.8 * Math.min(1, i / 9)));
      }
      g.fill();
    }
    g.filter = "none";
    for (const [many, dense, thin, loose] of [[260, 0.12, 2, 0.85], [520, 0.2, 0.8, 1.08]]) {
      for (let i = 0; i < many; i++) {
        const u = rng() * 0.97, side = rng() < 0.5 ? -1 : 1, near = Math.max(0, 1 - u / 0.42);
        // Toward the root it is all down: longer, looser, every way at once.
        const w = width(u) * loose * (0.75 + 0.3 * rng() + near * 0.45 * rng()), sweep = (15 + 9 * u) * (1 - near * 1.5 * rng()) + (rng() - 0.5) * 5;
        const tone = side > 0 ? 255 : 240;
        g.strokeStyle = `rgba(${tone},${tone},${tone - 3},${dense * (1 - near * 0.35)})`;
        g.lineWidth = thin * (0.7 + 0.6 * rng());
        barb(u, side, w, sweep, near * 9 * (rng() - 0.5));
      }
    }
    g.strokeStyle = "rgba(214,204,184,.9)";
    g.beginPath();
    for (let i = 0; i <= 24; i++) {
      const p = spine(-0.06 + (i / 24) * 0.86);
      if (i) g.lineTo(p.x, p.y);
      else g.moveTo(p.x, p.y);
    }
    g.lineWidth = 1.2;
    g.stroke();
  }
  return c;
}
