/** What is in front of the title: the still's light on the letters, and the snow that lies over their feet. */
import { PAINTED_ONCE, sizeCanvas } from "../kit";
import type { Field } from "./field";
import type { Scene } from "./layout";

/** The letters take the light of the still: cold and darker away from it, a trace of red on the side of the red blade. */
export function tintTitle(canvas: HTMLCanvasElement, l: Scene, logo: HTMLImageElement, dpr: number): void {
  const { ink } = l;
  canvas.getContext("2d", PAINTED_ONCE);
  const sized = sizeCanvas(canvas, ink.width, ink.height, dpr, 1_600_000);
  if (!sized) return;
  Object.assign(canvas.style, { left: `${ink.left}px`, top: `${ink.top}px` });
  const { ctx } = sized;
  const { width: W, height: H } = ink;
  ctx.drawImage(logo, 0, 0, W, H);
  ctx.globalCompositeOperation = "source-in";
  const across = ctx.createLinearGradient(0, 0.35 * H, W, 0);
  across.addColorStop(0, "rgb(24 58 120 / 0.36)");
  across.addColorStop(0.6, "rgb(38 86 160 / 0.2)");
  across.addColorStop(1, "rgb(90 140 215 / 0.05)");
  ctx.fillStyle = across;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "source-atop";
  const down = ctx.createLinearGradient(0, 0.45 * H, 0, H);
  down.addColorStop(0, "rgb(18 46 100 / 0)");
  down.addColorStop(1, "rgb(14 40 96 / 0.42)");
  ctx.fillStyle = down;
  ctx.fillRect(0, 0, W, H);
}

const REACH = { side: 34, up: 24, down: 7 };

export interface Feet {
  resize: (l: Scene, dpr: number) => void;
  /** Copies the snow in front of the title from the canvas behind it. While only the resting snow is on it. */
  draw: (l: Scene, f: Field, snow: HTMLCanvasElement) => void;
}

export function createFeet(canvas: HTMLCanvasElement): Feet {
  let ratio = 1;
  let [left, top, width, height] = [0, 0, 0, 0];
  let ctx: CanvasRenderingContext2D | null = null;
  return {
    resize(l, dpr) {
      const foot = l.ink.top + l.ink.height;
      left = Math.max(0, Math.floor(l.ink.left - REACH.side));
      top = Math.floor(foot - REACH.up * l.s);
      width = Math.ceil(l.ink.width + (l.ink.left - left) + REACH.side);
      height = Math.ceil((REACH.up + REACH.down) * l.s);
      const sized = sizeCanvas(canvas, width, height, dpr);
      ctx = sized?.ctx ?? null;
      ratio = sized?.size.dpr ?? 1;
      Object.assign(canvas.style, { left: `${left}px`, top: `${top}px` });
    },
    draw(l, f, snow) {
      if (!ctx) return;
      const { ground: g } = l;
      const near = Math.min(f.rows - 1, Math.floor(l.stand / f.cell));
      const k = snow.width / l.width;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height);
      const i0 = Math.max(0, Math.floor((left - g.x0) / f.cell));
      const i1 = Math.min(f.cols - 1, Math.ceil((left + width - g.x0) / f.cell));
      for (let i = i0; i <= i1; i++) {
        let line = Infinity;
        for (let j = Math.max(0, near - 34); j <= near; j++) line = Math.min(line, f.line[j] - f.data[(j * f.cols + i) * 2]);
        ctx.lineTo(g.x0 + i * f.cell - left, Math.min(height, line - top));
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(snow, left * k, top * k, width * k, height * k, 0, 0, width, height);
      ctx.restore();
    },
  };
}
