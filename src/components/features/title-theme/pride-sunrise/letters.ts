/**
 * The light on the title. Before dawn the letters lie in shadow with a warm edge towards the sun; when it is free the
 * light runs over them, away from it. Painted from the logo's own pixels; it only covers or warms them.
 */
import { clamp, lerp, type Rect, sizeCanvas, smoothstep } from "../kit";

export interface LetterLight {
  /** 0..1.. : how far the light has come over the letters. */
  lit: number;
  /** 0..1: the warmth of their edges. */
  edge: number;
  /** 0 = the sun is low, 1 = high. */
  high: number;
  flash: number;
}
export interface Letters {
  place: (ink: Rect, dpr: number, above: boolean) => void;
  draw: (l: LetterLight) => void;
}

/** How dark they are before dawn. */
const SHADOW = 0.5;

const sheet = (w: number, h: number): CanvasRenderingContext2D | null => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c.getContext("2d");
};

export function createLetters(canvas: HTMLCanvasElement, logo: HTMLImageElement): Letters {
  let ctx: CanvasRenderingContext2D | null = null;
  let ink: Rect | null = null;
  let above = false;
  let shade: HTMLCanvasElement | null = null;
  let low: HTMLCanvasElement | null = null;
  let high: HTMLCanvasElement | null = null;
  let face: HTMLCanvasElement | null = null;
  let last = "";
  let made = "";

  /** The logo in one colour; only the edge facing (dx, dy) when a width is given. */
  const tinted = (w: number, h: number, colour: string | null, dx = 0, dy = 0): HTMLCanvasElement | null => {
    const c = sheet(w, h);
    if (!c) return null;
    c.imageSmoothingQuality = "high";
    c.drawImage(logo, 0, 0, w, h);
    if (dx || dy) {
      c.globalCompositeOperation = "destination-out";
      for (const k of [0.4, 1]) {
        c.globalAlpha = k === 1 ? 0.6 : 1;
        c.drawImage(logo, -dx * k, -dy * k, w, h);
      }
      c.globalAlpha = 1;
    }
    if (!colour) return c.canvas;
    c.globalCompositeOperation = "source-in";
    c.fillStyle = colour;
    c.fillRect(0, 0, w, h);
    return c.canvas;
  };
  return {
    place: (rect, dpr, over) => {
      const key = [rect.width, rect.height, dpr, over].map((n) => Number(n).toFixed(1)).join();
      canvas.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
      ink = rect;
      above = over;
      if (key === made) return;
      made = key;
      last = "";
      ctx = sizeCanvas(canvas, rect.width, rect.height, dpr)?.ctx ?? null;
      const [w, h] = [canvas.width, canvas.height];
      const d = Math.max(1.6, h * 0.034);
      face = tinted(w, h, null);
      shade = tinted(w, h, "rgb(16,4,8)");
      low = tinted(w, h, "rgb(255,120,34)", over ? 0 : d, over ? -d : -d * 0.12);
      high = tinted(w, h, "rgb(255,232,170)", over ? 0 : d * 0.72, -d * 0.72);
    },
    draw: (l) => {
      if (!ctx || !ink || !shade || !low || !high || !face) return;
      const key = [l.lit, l.edge, l.high, l.flash].map((n) => Math.round(n * 90)).join();
      if (key === last) return;
      last = key;
      const { width: w, height: h } = canvas;
      const c = ctx;
      const span = above ? h : w;
      // Where the light's edge is, from the sun's side (0) to the far one (1).
      const at = lerp(-0.35, 1.05, clamp(l.lit, 0, 1));
      const ramp = (from: string, to: string, a: number, b: number) => {
        const p = (t: number) => (above ? t * span : (1 - t) * span);
        const g = above ? c.createLinearGradient(0, p(a), 0, p(b)) : c.createLinearGradient(p(a), 0, p(b), 0);
        g.addColorStop(0, from);
        g.addColorStop(1, to);
        return g;
      };
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = "source-over";
      c.globalAlpha = 1;
      c.clearRect(0, 0, w, h);
      if (l.lit < 1) {
        c.globalAlpha = SHADOW;
        c.drawImage(shade, 0, 0);
        c.globalAlpha = 1;
        c.globalCompositeOperation = "destination-in";
        c.fillStyle = ramp("rgba(0,0,0,0)", "#000", at, at + 0.35);
        c.fillRect(0, 0, w, h);
      }
      c.globalCompositeOperation = "source-over";
      if (l.edge > 0.01) {
        // The warm edge is strongest next to the sun.
        c.globalAlpha = l.edge * (1 - l.high * 0.8);
        c.drawImage(low, 0, 0);
        c.globalAlpha = l.edge * l.high * 0.75;
        c.drawImage(high, 0, 0);
        c.globalAlpha = 1;
      }
      const wave = l.flash * smoothstep(0, 0.1, l.lit);
      if (wave > 0.01) {
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = wave * 0.55;
        c.drawImage(high, 0, 0);
        c.globalAlpha = wave * 0.4;
        c.drawImage(face, 0, 0);
        c.globalAlpha = 1;
      }
    },
  };
}
