/** The picture right of the title when the lamp goes out: night on the wood, his gap left open. Painted once, only its opacity moves. */
import { PAINTED_ONCE } from "../kit";
import { splitAt, type Scene } from "./layout";

const SCALE = 0.25;

export function paintDusk(canvas: HTMLCanvasElement, s: Scene): void {
  const { pic } = s;
  const left = pic.left + 0.35 * pic.width;
  const [w, h] = [Math.max(1, Math.round((s.width - left) * SCALE)), Math.max(1, Math.round(s.height * SCALE))];
  canvas.width = w;
  canvas.height = h;
  Object.assign(canvas.style, { left: `${left}px`, top: "0px", width: `${s.width - left}px`, height: `${s.height}px` });
  const ctx = canvas.getContext("2d", PAINTED_ONCE);
  if (!ctx) return;
  ctx.fillStyle = "#040303";
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "destination-out";
  const path = (grow: number) => {
    ctx.beginPath();
    for (const side of [0, 1] as const) {
      for (let i = 0; i <= 32; i++) {
        const v = side ? 1 - i / 32 : i / 32;
        const x = (pic.left + splitAt(v)[side] * pic.width + (side ? grow : -grow) - left) * SCALE;
        ctx.lineTo(x, (pic.top + v * pic.height) * SCALE);
      }
    }
    ctx.closePath();
  };
  // His light runs out a little over the splintered edge.
  ctx.fillStyle = "rgba(0,0,0,.075)";
  for (let i = 1; i <= 9; i++) {
    path(i * i * 0.55);
    ctx.fill();
  }
  ctx.fillStyle = "#000";
  path(-1);
  ctx.fill();
}
