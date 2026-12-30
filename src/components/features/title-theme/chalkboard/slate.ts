import { canvasSize, clamp, createRng, type Rect } from "../kit";
import type { Pen } from "./letters";

/**
 * Real chalk: it is written on a hidden sheet as plain strokes, and shown through
 * the grain of the board (chalk only takes on the high spots). Only the touched
 * rectangle is composed again.
 */
export interface Chalk {
  write: (a: Pen, b: Pen, thick: number) => void;
  /** The eraser's felt over a stretch: takes most of it, drags a pale streak along. */
  rub: (a: Pen, b: Pen, size: number) => void;
  /** A hand over it: chalk is pulled along and thins out. */
  smear: (at: Pen, dx: number, dy: number, r: number) => void;
  /** Everything fades to `keep` (the ghosts of old lines). */
  fade: (keep: number) => void;
  clear: () => void;
  /** Shows what changed since the last call. */
  flush: () => void;
}

/** The board's tooth, one alpha per device pixel: fine noise with a slight lie from left to right. `dusk` darkens the left like the board. */
function grainOf(w: number, h: number, dpr: number, dusk: number): HTMLCanvasElement {
  const g = document.createElement("canvas");
  g.width = w;
  g.height = h;
  const c = g.getContext("2d");
  if (!c) return g;
  const rng = createRng(77);
  const img = c.createImageData(w, h);
  const cell = Math.max(1, Math.round(dpr * 0.75));
  const row = new Float32Array(Math.ceil(w / cell) + 1);
  for (let y = 0; y < h; y++) {
    if (y % cell === 0) for (let i = 0; i < row.length; i++) row[i] = row[i] * 0.25 + rng() * 0.75;
    for (let x = 0; x < w; x++) {
      const n = row[(x / cell) | 0];
      const tooth = clamp(0.42 + n * 1.25 - (n < 0.13 ? 0.35 : 0), 0.1, 1);
      const shade = 1 - dusk * 0.42 * clamp(1 - x / (w * 0.55), 0, 1);
      img.data[(y * w + x) * 4 + 3] = 255 * tooth * shade;
    }
  }
  c.putImageData(img, 0, 0);
  return g;
}

export function createChalk(view: HTMLCanvasElement, box: Rect, dpr: number, dusk: number): Chalk | null {
  const size = canvasSize(box.width, box.height, dpr);
  view.width = size.width;
  view.height = size.height;
  Object.assign(view.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  const sheet = document.createElement("canvas");
  sheet.width = size.width;
  sheet.height = size.height;
  const s = sheet.getContext("2d");
  const v = view.getContext("2d");
  if (!s || !v) return null;
  const grain = grainOf(size.width, size.height, size.dpr, dusk);
  const base = () => s.setTransform(size.dpr, 0, 0, size.dpr, -box.left * size.dpr, -box.top * size.dpr);
  base();
  s.lineCap = "round";
  s.lineJoin = "round";
  let dirty: [number, number, number, number] | null = null;
  const touch = (x0: number, y0: number, x1: number, y1: number, pad: number) => {
    const d: [number, number, number, number] = [Math.min(x0, x1) - pad, Math.min(y0, y1) - pad, Math.max(x0, x1) + pad, Math.max(y0, y1) + pad];
    dirty = dirty ? [Math.min(dirty[0], d[0]), Math.min(dirty[1], d[1]), Math.max(dirty[2], d[2]), Math.max(dirty[3], d[3])] : d;
  };
  const all = () => touch(box.left, box.top, box.left + box.width, box.top + box.height, 2);
  const seg = (a: Pen, b: Pen) => {
    s.beginPath();
    s.moveTo(a.x, a.y);
    s.lineTo(b.x, b.y);
    s.stroke();
  };
  return {
    write(a, b, thick) {
      s.strokeStyle = "rgba(247,248,240,0.96)";
      s.lineWidth = thick;
      seg(a, b);
      touch(a.x, a.y, b.x, b.y, thick);
    },
    rub(a, b, r) {
      s.save();
      s.lineCap = "butt";
      s.globalCompositeOperation = "destination-out";
      s.strokeStyle = "rgba(0,0,0,0.9)";
      s.lineWidth = r * 2;
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const over = { x: ((b.x - a.x) / l) * r * 0.36, y: ((b.y - a.y) / l) * r * 0.36 };
      seg({ x: a.x - over.x, y: a.y - over.y }, { x: b.x + over.x, y: b.y + over.y });
      s.globalCompositeOperation = "source-over";
      for (let i = -3; i <= 3; i++) {
        s.strokeStyle = `rgba(240,246,236,${0.018 + 0.016 * ((i * 7 + 21) % 4)})`;
        s.lineWidth = r * (0.08 + 0.07 * ((i + 4) % 3));
        seg({ x: a.x, y: a.y + (i / 3) * r * 0.92 }, { x: b.x, y: b.y + (i / 3) * r * 0.92 });
      }
      s.restore();
      touch(a.x, a.y, b.x, b.y, r * 1.5);
    },
    smear(at, dx, dy, r) {
      s.save();
      s.beginPath();
      s.arc(at.x, at.y, r, 0, 7);
      s.clip();
      s.setTransform(1, 0, 0, 1, 0, 0);
      for (const [k, a] of [[1, 0.5], [0.5, 0.42]] as const) {
        s.globalAlpha = a;
        s.drawImage(sheet, dx * k * size.dpr, dy * k * size.dpr);
      }
      base();
      s.globalAlpha = 1;
      s.globalCompositeOperation = "destination-out";
      s.fillStyle = "rgba(0,0,0,0.3)";
      s.fillRect(at.x - r, at.y - r, 2 * r, 2 * r);
      s.globalCompositeOperation = "source-over";
      s.fillStyle = "rgba(240,246,236,0.035)";
      s.fillRect(at.x - r, at.y - r, 2 * r, 2 * r);
      s.restore();
      touch(at.x, at.y, at.x, at.y, r + 2);
    },
    fade(keep) {
      s.save();
      s.globalCompositeOperation = "destination-out";
      s.fillStyle = `rgba(0,0,0,${1 - keep})`;
      s.fillRect(box.left, box.top, box.width, box.height);
      s.restore();
      all();
    },
    clear() {
      s.clearRect(box.left, box.top, box.width, box.height);
      all();
    },
    flush() {
      if (!dirty) return;
      const x = Math.max(0, Math.floor((dirty[0] - box.left) * size.dpr));
      const y = Math.max(0, Math.floor((dirty[1] - box.top) * size.dpr));
      const w = Math.min(size.width, Math.ceil((dirty[2] - box.left) * size.dpr)) - x;
      const h = Math.min(size.height, Math.ceil((dirty[3] - box.top) * size.dpr)) - y;
      dirty = null;
      if (w <= 0 || h <= 0) return;
      v.save();
      v.beginPath();
      v.rect(x, y, w, h);
      v.clip();
      v.clearRect(x, y, w, h);
      v.drawImage(sheet, x, y, w, h, x, y, w, h);
      v.globalCompositeOperation = "destination-in";
      v.drawImage(grain, x, y, w, h, x, y, w, h);
      v.restore();
    },
  };
}
