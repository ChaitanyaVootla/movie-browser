import { createRng } from "../kit";

type Ctx = CanvasRenderingContext2D;

/**
 * A patch of the purple door where the light falls: brushed old enamel, the edge of
 * a raised panel, the nail, the peephole. It runs out into the dark on every side.
 * Origin = the middle of the frame, `h` = the frame's height; the canvas spans +-w2, +-h2.
 */
export function paintDoor(c: Ctx, h: number, w2: number, h2: number): void {
  const rng = createRng(1668);
  c.save();
  c.fillStyle = "#6a5a9c";
  c.fillRect(-w2, -h2, 2 * w2, 2 * h2);
  // Brush marks, long and vertical, some still wet-edged under the light.
  for (let i = 0; i < 620; i++) {
    const x = -w2 + 2 * w2 * rng();
    const y = -h2 + 2 * h2 * rng();
    const l = h * (0.12 + 0.5 * rng());
    const light = rng() < 0.5;
    c.strokeStyle = light ? `rgba(176,162,222,${0.03 + 0.07 * rng()})` : `rgba(38,26,74,${0.04 + 0.09 * rng()})`;
    c.lineWidth = h * (0.002 + 0.011 * rng() ** 2);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + (rng() - 0.5) * h * 0.02, y + l / 2, x + (rng() - 0.5) * h * 0.02, y + l);
    c.stroke();
  }
  // Uneven coats: soft clouds.
  for (let i = 0; i < 16; i++) {
    const r = h * (0.15 + 0.3 * rng());
    const [x, y] = [-w2 + 2 * w2 * rng(), -h2 + 2 * h2 * rng()];
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rng() < 0.5 ? "rgba(150,132,206,0.12)" : "rgba(40,28,80,0.14)");
    g.addColorStop(1, "rgba(80,66,130,0)");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // The panel's moulding: a rail below and a stile on the left, each a lit edge, a face, a dark groove.
  const rail = (horizontal: boolean, at: number) => {
    const bands: [number, number, string][] = [
      [-0.004, 0.012, "rgba(20,12,44,0.75)"],
      [0.008, 0.026, "rgba(168,152,216,0.34)"],
      [0.034, 0.02, "rgba(44,32,84,0.5)"],
      [0.054, 0.008, "rgba(190,176,232,0.4)"],
      [0.062, 0.014, "rgba(18,10,40,0.6)"],
    ];
    for (const [o, t, fill] of bands) {
      c.fillStyle = fill;
      if (horizontal) c.fillRect(-w2, h * (at + o), 2 * w2, h * t);
      else c.fillRect(h * (at + o), -h2, h * t, 2 * h2);
    }
  };
  rail(true, 0.61);
  rail(false, -0.63);
  // Dings: a few nicks to the old white, scuffs from moving things in and out.
  for (let i = 0; i < 9; i++) {
    const [x, y] = [h * (rng() - 0.5) * 1.3, h * (rng() - 0.5) * 1.3];
    const r = h * (0.003 + 0.006 * rng());
    c.fillStyle = "rgba(20,12,44,0.55)";
    c.beginPath();
    c.ellipse(x + r * 0.4, y + r * 0.5, r * 1.5, r, rng() * 3, 0, 7);
    c.fill();
    c.fillStyle = "rgba(204,196,222,0.75)";
    c.beginPath();
    c.ellipse(x, y, r * 1.3, r * 0.8, rng() * 3, 0, 7);
    c.fill();
  }
  // The light: a warm pool from the upper left, gone before the edges.
  c.globalCompositeOperation = "multiply";
  const warm = c.createRadialGradient(-h * 0.16, -h * 0.2, h * 0.08, 0, 0, h * 0.95);
  warm.addColorStop(0, "rgb(255,246,232)");
  warm.addColorStop(0.45, "rgb(206,192,204)");
  warm.addColorStop(1, "rgb(64,54,84)");
  c.fillStyle = warm;
  c.fillRect(-w2, -h2, 2 * w2, 2 * h2);
  c.globalCompositeOperation = "destination-in";
  c.scale(w2, h2);
  const mask = c.createRadialGradient(-0.03, -0.03, 0.2, 0, 0, 1);
  mask.addColorStop(0, "rgba(0,0,0,1)");
  mask.addColorStop(0.42, "rgba(0,0,0,0.96)");
  mask.addColorStop(0.68, "rgba(0,0,0,0.6)");
  mask.addColorStop(0.86, "rgba(0,0,0,0.2)");
  mask.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = mask;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
  paintNail(c, 0, -h * 0.505, h * 0.017);
  paintPeephole(c, h * 0.043);
}

function paintNail(c: Ctx, x: number, y: number, r: number): void {
  c.fillStyle = "rgba(10,5,24,0.5)";
  c.beginPath();
  c.ellipse(x + r * 0.7, y + r * 0.9, r * 1.1, r, 0, 0, 7);
  c.fill();
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r);
  g.addColorStop(0, "#d8d2c8");
  g.addColorStop(0.6, "#77706a");
  g.addColorStop(1, "#2e2a2c");
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
}

/** The lens as it sits in the door: a worn brass ring, black glass, one spark of the hall's lamp. */
export function paintPeephole(c: Ctx, r: number): void {
  c.fillStyle = "rgba(10,5,24,0.45)";
  c.beginPath();
  c.ellipse(r * 0.22, r * 0.3, r * 1.12, r * 1.1, 0, 0, 7);
  c.fill();
  const ring = c.createLinearGradient(-r, -r, r, r);
  ring.addColorStop(0, "#f1d692");
  ring.addColorStop(0.35, "#a8803a");
  ring.addColorStop(0.6, "#5c421c");
  ring.addColorStop(1, "#c79c50");
  c.fillStyle = ring;
  c.beginPath();
  c.arc(0, 0, r, 0, 7);
  c.fill();
  c.strokeStyle = "rgba(38,22,8,0.8)";
  c.lineWidth = r * 0.1;
  c.beginPath();
  c.arc(0, 0, r * 0.66, 0, 7);
  c.stroke();
  const glass = c.createRadialGradient(r * 0.1, r * 0.12, r * 0.04, 0, 0, r * 0.62);
  glass.addColorStop(0, "#c8a86a");
  glass.addColorStop(0.26, "#4a3620");
  glass.addColorStop(0.7, "#120c10");
  glass.addColorStop(1, "#05040a");
  c.fillStyle = glass;
  c.beginPath();
  c.arc(0, 0, r * 0.62, 0, 7);
  c.fill();
  c.fillStyle = "rgba(255,250,236,0.85)";
  c.beginPath();
  c.ellipse(-r * 0.24, -r * 0.28, r * 0.13, r * 0.08, -0.7, 0, 7);
  c.fill();
}
