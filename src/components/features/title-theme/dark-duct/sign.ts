/** The title in the dark: a shade over the page's own letters that the torch takes away. The logo itself stays the page's. */
import type { Point, Rect } from "../kit";

export interface Sign {
  place: (ink: Rect, dpr: number) => void;
  /** `shade`: how dark the letters are where no light falls (0..1); `light`: how much the torch takes away. */
  draw: (at: Point, radius: number, shade: number, light: number) => void;
}

export function createSign(canvas: HTMLCanvasElement, logo: HTMLImageElement): Sign {
  const mask = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  let ink: Rect | null = null;
  let k = 1;
  let last = "";
  return {
    place(box, dpr) {
      ink = box;
      k = dpr;
      last = "";
      const [w, h] = [Math.max(1, Math.round(box.width * dpr)), Math.max(1, Math.round(box.height * dpr))];
      canvas.width = mask.width = w;
      canvas.height = mask.height = h;
      Object.assign(canvas.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
      const m = mask.getContext("2d", { willReadFrequently: true });
      if (!m) return;
      m.imageSmoothingQuality = "high";
      m.drawImage(logo, 0, 0, w, h);
      m.globalCompositeOperation = "source-in";
      const g = m.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "rgb(16 30 40)");
      g.addColorStop(1, "rgb(5 10 15)");
      m.fillStyle = g;
      m.fillRect(0, 0, w, h);
    },
    draw(at, radius, shade, light) {
      if (!ink || !ctx) return;
      const key = [at.x, at.y, radius, shade * 120, light * 120].map(Math.round).join();
      if (key === last) return;
      last = key;
      const { width: w, height: h } = canvas;
      ctx.globalCompositeOperation = "copy";
      ctx.globalAlpha = shade;
      ctx.drawImage(mask, 0, 0);
      ctx.globalAlpha = 1;
      if (light < 0.02) return;
      ctx.globalCompositeOperation = "destination-out";
      const [x, y, r] = [(at.x - ink.left) * k, (at.y - ink.top) * k, radius * k];
      const g = ctx.createRadialGradient(x, y, r * 0.3, x, y, r);
      g.addColorStop(0, `rgb(0 0 0 / ${light})`);
      g.addColorStop(0.55, `rgb(0 0 0 / ${light * 0.72})`);
      g.addColorStop(1, "rgb(0 0 0 / 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
  };
}
