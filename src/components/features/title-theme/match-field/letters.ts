/** The fire on the title: warm light on the letters' upper edges where it burns behind them, and a dark breath round them that keeps them readable. */
import { PAINTED_ONCE, type Rect } from "../kit";
import type { FieldScene } from "./layout";
import { lightAt } from "./light";
import type { Play } from "./play";

const MARGIN = 26;
const SPANS = 40;

export const titleBox = (l: FieldScene): Rect => ({ left: l.ink.left - MARGIN, top: l.ink.top - MARGIN, width: l.ink.width + MARGIN * 2, height: l.ink.height + MARGIN * 2 });

export interface Letters {
  /** Repaints what stays (after a resize, or when the logo's own pixels have come). */
  prepare: (l: FieldScene, logo: HTMLImageElement | null, dpr: number) => void;
  draw: (p: Play) => void;
}

const sheet = (w: number, h: number, once: boolean) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d", once ? PAINTED_ONCE : undefined);
};

export function createLetters(canvas: HTMLCanvasElement): Letters {
  const ctx = canvas.getContext("2d");
  let shade: CanvasRenderingContext2D | null = null;
  let edges: CanvasRenderingContext2D | null = null;
  let lit: CanvasRenderingContext2D | null = null;
  const strip = sheet(SPANS, 1, true);
  const pixels = strip?.createImageData(SPANS, 1) ?? null;
  let last = "";
  return {
    prepare(l, logo, dpr) {
      last = "";
      const [w, h] = [canvas.width, canvas.height];
      shade = edges = lit = null;
      if (!logo) return;
      const [x, y, iw, ih] = [MARGIN * dpr, MARGIN * dpr, l.ink.width * dpr, l.ink.height * dpr];
      const put = (c: CanvasRenderingContext2D, dx: number, dy: number) => c.drawImage(logo, x + dx, y + dy, iw, ih);
      shade = sheet(w, h, true);
      edges = sheet(w, h, true);
      lit = sheet(w, h, false);
      if (!shade || !edges) return;
      // The letters' shadow, drawn from outside the sheet: only the soft shape lands on it.
      shade.shadowColor = "rgba(6,3,2,1)";
      for (const [blur, times] of [[16, 1], [6, 2]] as const) {
        shade.shadowBlur = blur * dpr;
        shade.shadowOffsetX = w * 2;
        for (let i = 0; i < times; i++) put(shade, -w * 2, 0);
      }
      shade.shadowColor = "transparent";
      shade.globalCompositeOperation = "destination-out";
      put(shade, 0, 0);
      const step = Math.max(1, (l.ink.height / 62) * 2.1) * dpr;
      put(edges, 0, 0);
      edges.globalCompositeOperation = "destination-out";
      put(edges, 0, step);
      edges.globalAlpha = 0.5;
      put(edges, 0, step * 0.5);
      // All of the letter takes a little of it.
      edges.globalCompositeOperation = "source-over";
      edges.globalAlpha = 0.34;
      put(edges, 0, 0);
    },
    draw(p) {
      if (!ctx || !shade || !edges || !lit || !strip || !pixels) return;
      const l = p.scene;
      let sum = "";
      for (let i = 0; i < SPANS; i++) {
        const x = l.ink.left - MARGIN + ((i + 0.5) / SPANS) * (l.ink.width + MARGIN * 2);
        const k = Math.round(230 * Math.min(1, 1.25 * lightAt(p.net, x, l.feet - l.s * 0.12)));
        pixels.data.set([255, 150 + k * 0.18, 44 + k * 0.1, k], i * 4);
        sum += k >> 4;
        sum += ",";
      }
      if (sum === last) return;
      last = sum;
      const [w, h] = [canvas.width, canvas.height];
      strip.putImageData(pixels, 0, 0);
      lit.globalCompositeOperation = "copy";
      lit.drawImage(strip.canvas, 0, 0, w, h);
      lit.globalCompositeOperation = "destination-in";
      lit.drawImage(edges.canvas, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(shade.canvas, 0, 0);
      ctx.drawImage(lit.canvas, 0, 0);
    },
  };
}
