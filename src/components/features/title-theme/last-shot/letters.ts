/** Firelight on the title: the edges of its letters that face the burning window, painted once from its own pixels. */
import { sizeCanvas, type Rect } from "../kit";

/** `from` = where the light stands as seen from the logo: beside it (wide screens) or above it (phones). */
export function paintLetterLight(canvas: HTMLCanvasElement, logo: HTMLImageElement, ink: Rect, dpr: number, from: "right" | "above"): void {
  const sized = sizeCanvas(canvas, ink.width, ink.height, dpr);
  if (!sized) return;
  const { ctx } = sized;
  const { width: w, height: h } = ink;
  const d = Math.max(1, h * 0.022);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(logo, 0, 0, w, h);
  ctx.globalCompositeOperation = "destination-out";
  ctx.drawImage(logo, from === "right" ? -d : 0, from === "right" ? d * 0.25 : d, w, h);
  ctx.globalCompositeOperation = "source-over";
  // A breath of the same light over the whole face of the letters.
  ctx.globalAlpha = 0.34;
  ctx.drawImage(logo, 0, 0, w, h);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-in";
  const g = from === "right" ? ctx.createLinearGradient(w, 0, 0, 0) : ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "rgba(255,196,120,1)");
  g.addColorStop(0.35, "rgba(255,168,88,0.8)");
  g.addColorStop(1, "rgba(255,150,70,0.28)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
}
