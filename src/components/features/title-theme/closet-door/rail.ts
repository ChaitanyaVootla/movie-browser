/** The factory overhead: an I-beam with its hangers, the hoist that rides on it, the chain. Painted once each. */
import { createRng } from "../kit";

export const BEAM = 11;
export const CAR = { w: 34, h: 19 };

/** The beam along the top of a canvas `w` wide, its lower flange at BEAM; it fades out between `from` and `to`. */
export function paintRail(c: CanvasRenderingContext2D, w: number, y: number, from: number, to: number): void {
  const rng = createRng(585);
  for (let x = 58; x < w; x += 172) {
    // Hangers up to a ceiling nobody sees.
    c.fillStyle = "#15161b";
    c.fillRect(x - 3, 0, 6, y);
    c.fillStyle = "rgba(150,156,172,0.35)";
    c.fillRect(x + 1.6, 0, 1, y);
    c.fillStyle = "#1c1d23";
    c.fillRect(x - 9, y - 2.5, 18, 3.5);
  }
  const g = c.createLinearGradient(0, y, 0, y + BEAM);
  for (const [at, colour] of [[0, "#6d7280"], [0.13, "#3a3d46"], [0.2, "#121318"], [0.62, "#1d1f26"], [0.72, "#30333b"], [0.8, "#8b90a0"], [0.88, "#4b4f5a"], [1, "#14151a"]] as const) g.addColorStop(at, colour);
  c.fillStyle = g;
  c.fillRect(0, y, w, BEAM);
  for (let i = 0; i < w / 5; i++) {
    const x = rng() * w;
    const low = rng() < 0.6;
    c.fillStyle = rng() < 0.45 ? `rgba(120,62,26,${0.1 + rng() * 0.3})` : `rgba(205,212,228,${0.05 + rng() * 0.22})`;
    c.fillRect(x, low ? y + BEAM * 0.76 : y + rng() * BEAM * 0.8, 3 + rng() * 26, 0.6 + rng() * 0.9);
  }
  for (let x = 144; x < w; x += 172) {
    // Where two lengths are bolted together.
    c.fillStyle = "#0c0d11";
    c.fillRect(x, y, 1.2, BEAM);
    c.fillStyle = "#4a4e59";
    for (const dx of [-7, 7]) c.fillRect(x + dx - 1, y + BEAM * 0.4, 2.2, 2.2);
  }
  c.globalCompositeOperation = "destination-in";
  const fade = c.createLinearGradient(from, 0, to, 0);
  fade.addColorStop(0, "rgba(0,0,0,1)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = fade;
  c.fillRect(0, 0, w, y + BEAM + 2);
  c.globalCompositeOperation = "source-over";
}
/** The hoist: four wheels on the lower flange, a housing under it, once yellow. */
export function paintCar(c: CanvasRenderingContext2D): void {
  const { w, h } = CAR;
  c.fillStyle = "#0b0c10";
  for (const x of [6, w - 6]) {
    c.beginPath();
    c.arc(x, 4, 4, 0, 7);
    c.fill();
  }
  c.fillStyle = "#767b89";
  for (const x of [6, w - 6]) {
    c.beginPath();
    c.arc(x - 0.4, 3.6, 1.7, 0, 7);
    c.fill();
  }
  const g = c.createLinearGradient(0, 5, 0, h);
  g.addColorStop(0, "#a8761a");
  g.addColorStop(0.4, "#7c5410");
  g.addColorStop(1, "#33220a");
  c.fillStyle = g;
  c.beginPath();
  c.roundRect(2, 6, w - 4, h - 7, 2);
  c.fill();
  c.fillStyle = "rgba(255,228,160,0.5)";
  c.fillRect(3, 6.4, w - 6, 0.9);
  c.fillStyle = "#17130c";
  for (let i = 0; i < 3; i++) c.fillRect(w / 2 - 6 + i * 4.5, 10, 2.4, 5);
  const rng = createRng(12);
  for (let i = 0; i < 26; i++) {
    c.fillStyle = `rgba(28,20,12,${0.15 + rng() * 0.45})`;
    c.fillRect(3 + rng() * (w - 8), 7 + rng() * (h - 10), 0.8 + rng() * 2.4, 0.6 + rng() * 1.2);
  }
}
/** A chain down the middle of a `w` by `h` canvas: links seen flat, then edge on. */
export function paintChain(c: CanvasRenderingContext2D, w: number, h: number): void {
  const x = w / 2;
  for (let y = h - 4, i = 0; y > -6; y -= 5.2, i++) {
    if (i % 2) {
      c.fillStyle = "#23252c";
      c.fillRect(x - 1.1, y - 4, 2.2, 8);
      c.fillStyle = "#8d93a3";
      c.fillRect(x + 0.1, y - 3.2, 0.8, 5.5);
      continue;
    }
    for (const [colour, width] of [["#0c0d11", 2.6], ["#585d6a", 1.5]] as const) {
      c.strokeStyle = colour;
      c.lineWidth = width;
      c.beginPath();
      c.ellipse(x, y, 2.5, 4, 0, 0, 7);
      c.stroke();
    }
    c.fillStyle = "rgba(205,212,228,0.7)";
    c.fillRect(x + 1.9, y - 2.4, 0.8, 2.4);
  }
}
