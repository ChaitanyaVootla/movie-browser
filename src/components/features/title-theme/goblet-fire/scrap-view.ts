/**
 * The burning scrap on screen: its art (a torn bit of old parchment with a few
 * unreadable ink marks, no name), its burn written into a small canvas each
 * frame, the glow of its burning edge, and the CSS transform that carries it
 * along its flight (spin, the flutter's tip, and the curl as it burns).
 */

import type { Rng } from "./flame";
import {
  renderScrap,
  scrapDone,
  scrapField,
  scrapFront,
  scrapPose,
  stepScrap,
  throwScrap,
  type ScrapField,
  type ScrapFlight,
} from "./scrap";

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The canvas is this many scrap widths across (room for the glow round it). */
const PAD = 2.2;

/** Draws a torn scrap of parchment with a few ink marks; returns its pixels. */
function drawArt(w: number, h: number, rng: Rng): Uint8ClampedArray | null {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  // A torn outline: a rough quadrilateral with jagged edges.
  const m = Math.max(1.5, w * 0.06);
  const pts: [number, number][] = [];
  const side = (x0: number, y0: number, x1: number, y1: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const jag = (rng() - 0.5) * m * 1.3;
      const nx = -(y1 - y0);
      const ny = x1 - x0;
      const len = Math.hypot(nx, ny) || 1;
      pts.push([lerp(x0, x1, t) + (nx / len) * jag, lerp(y0, y1, t) + (ny / len) * jag]);
    }
  };
  const k = () => (rng() - 0.5) * m;
  const tl: [number, number] = [m + k(), m + k()];
  const tr: [number, number] = [w - m + k(), m * 1.4 + k()];
  const br: [number, number] = [w - m * 1.3 + k(), h - m + k()];
  const bl: [number, number] = [m * 1.2 + k(), h - m * 1.2 + k()];
  side(tl[0], tl[1], tr[0], tr[1], 9);
  side(tr[0], tr[1], br[0], br[1], 6);
  side(br[0], br[1], bl[0], bl[1], 9);
  side(bl[0], bl[1], tl[0], tl[1], 6);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "rgb(226, 208, 168)");
  g.addColorStop(0.6, "rgb(212, 190, 146)");
  g.addColorStop(1, "rgb(188, 162, 118)");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Age: a few soft stains.
  for (let i = 0; i < 5; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = lerp(0.15, 0.4, rng()) * w;
    const s = ctx.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, "rgba(140, 104, 60, 0.22)");
    s.addColorStop(1, "rgba(140, 104, 60, 0)");
    ctx.fillStyle = s;
    ctx.fillRect(0, 0, w, h);
  }
  // A few lines of quick, unreadable hand: loops and strokes, no letters.
  ctx.strokeStyle = "rgba(42, 28, 20, 0.85)";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(1, w * 0.028);
  const lines = 2 + Math.floor(rng() * 2);
  for (let l = 0; l < lines; l++) {
    const y = h * (0.32 + (l * 0.42) / lines) + (rng() - 0.5) * h * 0.05;
    let x = w * lerp(0.16, 0.26, rng());
    const end = w * lerp(0.62, 0.84, rng());
    ctx.beginPath();
    ctx.moveTo(x, y);
    while (x < end) {
      const step = w * lerp(0.05, 0.1, rng());
      const up = h * lerp(0.06, 0.16, rng()) * (rng() < 0.5 ? 1 : -0.6);
      ctx.quadraticCurveTo(x + step * 0.5, y - up, x + step, y + (rng() - 0.5) * h * 0.03);
      x += step;
      if (rng() < 0.18) {
        x += w * 0.05;
        ctx.moveTo(x, y);
      }
    }
    ctx.stroke();
  }
  ctx.restore();
  return ctx.getImageData(0, 0, w, h).data;
}

export interface ScrapView {
  /** Launches a scrap from (x, y) in hero px. */
  launch(x: number, y: number, flameH: number, land: { x: number; y: number }, now: number): void;
  /** Advances and draws it; false when there is none. */
  frame(dt: number, now: number): boolean;
  alive(): boolean;
  /** Its size (CSS px); call when the scene changes. */
  resize(width: number, dpr: number): void;
  clear(): void;
}

export function createScrapView(canvas: HTMLCanvasElement, rng: Rng): ScrapView {
  const ctx = canvas.getContext("2d");
  let cssW = 30;
  let dpr = 1;
  let sw = 0;
  let sh = 0;
  let flight: ScrapFlight | null = null;
  let art: Uint8ClampedArray | null = null;
  let field: ScrapField | null = null;
  let image: ImageData | null = null;

  const hide = () => {
    canvas.style.visibility = "hidden";
  };

  return {
    resize(width: number, scale: number) {
      cssW = width;
      dpr = scale;
      const box = Math.ceil(width * PAD);
      canvas.width = Math.round(box * dpr);
      canvas.height = Math.round(box * dpr);
      canvas.style.width = `${box}px`;
      canvas.style.height = `${box}px`;
    },
    launch(x, y, flameH, land, now) {
      if (!ctx) return;
      sw = Math.max(8, Math.round(cssW * dpr));
      sh = Math.max(6, Math.round(cssW * 0.74 * dpr));
      art = drawArt(sw, sh, rng);
      if (!art) return;
      field = scrapField(art, sw, sh, Math.floor(rng() * 1e6));
      image = new ImageData(new Uint8ClampedArray(art), sw, sh);
      flight = throwScrap(x, y, flameH, land, cssW, rng, now);
    },
    alive() {
      return flight !== null;
    },
    frame(dt, now) {
      if (!flight || !ctx || !art || !field || !image) return false;
      if (scrapDone(flight, now)) {
        flight = null;
        hide();
        return false;
      }
      stepScrap(flight, dt);
      const p = scrapPose(flight, now);
      const glow = renderScrap(image.data, art, field, scrapFront(p.burn, field), p.heat, p.dark, now);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const ox = Math.round((canvas.width - sw) / 2);
      const oy = Math.round((canvas.height - sh) / 2);
      ctx.putImageData(image, ox, oy);
      if (glow.amount > 0 && p.heat > 0.02) {
        // The burning edge's light round it.
        const gx = ox + glow.x;
        const gy = oy + glow.y;
        const r = sw * 0.95;
        const strength = Math.min(1, glow.amount / (sw * 2.5)) * p.heat;
        const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
        g.addColorStop(0, `rgba(255, 150, 60, ${(0.55 * strength).toFixed(3)})`);
        g.addColorStop(0.4, `rgba(255, 90, 30, ${(0.2 * strength).toFixed(3)})`);
        g.addColorStop(1, "rgba(255, 80, 20, 0)");
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = "source-over";
      }
      const box = canvas.width / dpr;
      canvas.style.transform =
        `translate3d(${(p.x - box / 2).toFixed(1)}px, ${(p.y - box / 2).toFixed(1)}px, 0) ` +
        `perspective(${Math.round(cssW * 8)}px) rotate(${p.rot.toFixed(3)}rad) rotateX(${p.tilt.toFixed(3)}rad) ` +
        `scale(${p.curlX.toFixed(3)}, ${p.curlY.toFixed(3)})`;
      canvas.style.opacity = p.alpha.toFixed(3);
      canvas.style.visibility = "visible";
      return true;
    },
    clear() {
      flight = null;
      hide();
    },
  };
}
