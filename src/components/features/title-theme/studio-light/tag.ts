/** The card tag on the lamp's yoke: which star it plays. Typed by our own hand, string and eyelet on top. */
import { createRng } from "../kit";

/** Card and string, shares of the tag's width. */
export const TAG = { tall: 0.4, string: 0.26 };

export function paintTag(c: CanvasRenderingContext2D, w: number): void {
  const [cw, top, tall] = [w * 0.94, w * TAG.string, w * TAG.tall];
  const rng = createRng(9);
  c.clearRect(0, 0, w, top + tall + 2);
  c.strokeStyle = "rgba(150,138,112,0.9)";
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(w / 2, 0);
  c.lineTo(w / 2, top + tall * 0.16);
  c.stroke();
  c.save();
  c.translate(w / 2, top);
  c.rotate(-0.025);
  const g = c.createLinearGradient(0, 0, cw * 0.3, tall);
  g.addColorStop(0, "#c9bc99");
  g.addColorStop(1, "#a5946c");
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-cw / 2 + 3, 0);
  c.lineTo(cw / 2 - 3, 0);
  c.lineTo(cw / 2, 3);
  c.lineTo(cw / 2 - 0.6, tall);
  c.lineTo(-cw / 2 + 0.4, tall - 0.6);
  c.lineTo(-cw / 2, 3);
  c.closePath();
  c.fill();
  // Handled for years: thumb marks and a crease.
  for (let i = 0; i < 16; i++) {
    c.fillStyle = `rgba(70,50,26,${0.05 + 0.1 * rng()})`;
    c.beginPath();
    c.ellipse((rng() - 0.5) * cw * 0.94, tall * (0.1 + 0.85 * rng()), 1 + rng() * 3, 0.7 + rng() * 1.4, rng() * 3, 0, 7);
    c.fill();
  }
  c.fillStyle = "#3a3226";
  c.beginPath();
  c.arc(0, tall * 0.15, 1.2, 0, 7);
  c.fill();
  c.fillStyle = "#231814";
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.font = `700 ${(tall * 0.62).toFixed(1)}px "Courier New", ui-monospace, monospace`;
  const word = "SIRIUS";
  const step = (cw * 0.86) / word.length;
  [...word].forEach((letter, i) => c.fillText(letter, (i - (word.length - 1) / 2) * step, tall * 0.84 + (rng() - 0.5) * 0.9));
  c.restore();
}
