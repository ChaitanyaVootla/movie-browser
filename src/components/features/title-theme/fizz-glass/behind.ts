/** What the glass looks through: the still where it stands, the page's shade over it, the title. Painted once per layout, half in the page's own light, half in the still's. */
import { PAINTED_ONCE } from "../kit";
import type { Scene } from "./layout";

const DARK = "11,3,0";

export function paintBehind(l: Scene, still: CanvasImageSource, logo: CanvasImageSource): HTMLCanvasElement | null {
  const k = Math.min(1.5, 1600 / l.width);
  const c = document.createElement("canvas");
  c.width = Math.round(l.width * k);
  c.height = Math.round(l.height * k);
  const g = c.getContext("2d", PAINTED_ONCE);
  if (!g) return null;
  g.scale(k, k);
  g.fillStyle = `rgb(${DARK})`;
  g.fillRect(0, 0, l.width, l.height);
  g.imageSmoothingQuality = "high";
  const { left, top, width, height } = l.photo;
  // Left of the still the lights of the place go on: its first columns, mirrored.
  if (left > 0) {
    g.save();
    g.translate(2 * left, 0);
    g.scale(-1, 1);
    g.drawImage(still, left, top, width, height);
    g.restore();
  }
  g.drawImage(still, left, top, width, height);
  // Blown-out white is warm in the glass.
  g.globalCompositeOperation = "multiply";
  g.fillStyle = "rgb(255,232,196)";
  g.fillRect(0, 0, l.width, l.height);
  g.globalCompositeOperation = "source-over";
  // The page's shade, weaker: the glass gathers light.
  const across = g.createLinearGradient(left, 0, left + 0.35 * width, 0);
  const wide = l.phone || l.scale < 0.9;
  for (const [at, a] of [[0, 1], [0.2, 0.86], [0.4, 0.58], [0.6, 0.3], [0.8, 0.08], [1, 0]] as const) across.addColorStop(at, `rgba(${DARK},${a * (wide ? 0.25 : 0.5)})`);
  g.fillStyle = across;
  g.fillRect(0, 0, l.width, l.height);
  const down = g.createLinearGradient(0, top + height, 0, top + 0.62 * height);
  for (const [at, a] of [[0, 1], [0.25, 0.85], [0.5, 0.5], [0.75, 0.16], [1, 0]] as const) down.addColorStop(at, `rgba(${DARK},${a * 0.55})`);
  g.fillStyle = down;
  g.fillRect(0, 0, l.width, l.height);
  g.drawImage(logo, l.ink.left, l.ink.top, l.ink.width, l.ink.height);
  return c;
}
