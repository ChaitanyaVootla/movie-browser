/** Measures the hero for the swarm (where the picture, the letters and the words are) and paints what hides a bat: him, the letters, his face. */
import { backdropPoint, measureBackdrop, relRect, type LogoLedge, type Rect } from "../kit";
import { BODY, CAPE, FACE, insideShape } from "./picture";
import { tracePolygon } from "./photo";
import type { Vec4 } from "./gl-swarm";

/** Plain numbers: the runner compares two scenes to see whether anything moved. */
export interface Scene {
  width: number;
  height: number;
  phone: boolean;
  /** Where the letters are drawn, and the free px under them (to the next line of words). */
  title: Rect;
  hasLetters: boolean;
  below: number;
  /** The whole picture, also what is cut off. */
  picture: Rect;
  fade: Vec4;
  /** Words and controls: the hand is not shown over them. */
  words: Rect[];
  /** Ratings and buttons in one box: nobody flies there. */
  controls: Rect | null;
}

const round = (r: Rect): Rect => ({ left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) });

/** The box round some boxes. */
export function around(rects: readonly Rect[]): Rect {
  const [left, top] = [Math.min(...rects.map((r) => r.left)), Math.min(...rects.map((r) => r.top))];
  return { left, top, width: Math.max(...rects.map((r) => r.left + r.width)) - left, height: Math.max(...rects.map((r) => r.top + r.height)) - top };
}

export function measureScene(l: LogoLedge, section: HTMLElement, origin: DOMRect): Scene | null {
  const back = measureBackdrop(section, origin);
  if (!back || l.width < 200 || l.height < 160) return null;
  const [a, b] = [backdropPoint(back, 0, 0), backdropPoint(back, 1, 1)];
  const picture = round({ left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y });
  const box = (selector: string): Rect | null => {
    const r = section.querySelector(selector)?.getBoundingClientRect();
    return r && r.width > 1 && r.height > 1 ? round(relRect(r, origin)) : null;
  };
  const left = l.phone ? null : box(".hero-left-fade");
  // The left fade is a gradient that is clear long before its box ends: its last stop says where.
  const veil = left && section.querySelector(".hero-left-fade");
  const clear = veil ? Number(/([\d.]+)%\)$/.exec(getComputedStyle(veil).backgroundImage)?.[1] ?? 100) / 100 : 1;
  const low = box(l.phone ? ".hero-bottom-fade" : ".hero-bottom-fade-desktop");
  // The phone's lower fade is solid for its last 32 px.
  const solid = l.phone ? 32 : 0;
  const end = Math.min(l.height, back.rect.top + back.rect.height);
  const fade: Vec4 = [left ? left.left : -2000, left ? Math.round(left.width * clear) : 1000, low ? low.top + low.height - solid : end, Math.max(20, low ? low.height - solid : 80)];
  const title = l.ink ? round(l.ink) : box("h1") ?? { left: 48, top: Math.round(l.height * 0.55), width: Math.round(l.width * 0.3), height: 34 };
  const words = ["blockquote", "[data-testid='ratings-bar']", "[data-title-cta]"].map(box).filter((r): r is Rect => !!r);
  const bars = ["[data-testid='ratings-bar']", "[data-title-cta]"].map(box).filter((r): r is Rect => !!r);
  const controls = bars.length ? around(bars) : null;
  const next = words.filter((r) => r.top > title.top + title.height - 4).reduce((m, r) => Math.min(m, r.top), l.height);
  return { width: Math.round(l.width), height: Math.round(l.height), phone: l.phone, title, hasLetters: !!l.ink, below: next - title.top - title.height, picture, fade, words, controls };
}

/** Over his body or his cape. */
export const overHim = (p: Rect, x: number, y: number): boolean => {
  const [u, v] = [(x - p.left) / p.width, (y - p.top) / p.height];
  return insideShape(BODY, u, v) || insideShape(CAPE, u, v);
};

/** Red = him, green = the letters, blue = his face; half the hero's size is enough. */
export function paintMask(canvas: HTMLCanvasElement, s: Scene, body: CanvasImageSource | null, letters: CanvasImageSource | null): boolean {
  const k = s.phone ? 1 : 0.75;
  const [w, h] = [Math.round(s.width * k), Math.round(s.height * k)];
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const scratch = document.createElement("canvas");
  scratch.width = w;
  scratch.height = h;
  const one = scratch.getContext("2d");
  if (!ctx || !one) return false;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "lighter";
  const layer = (colour: string, draw: (c: CanvasRenderingContext2D) => void) => {
    one.globalCompositeOperation = "source-over";
    one.setTransform(1, 0, 0, 1, 0, 0);
    one.clearRect(0, 0, w, h);
    one.setTransform(k, 0, 0, k, 0, 0);
    draw(one);
    one.setTransform(1, 0, 0, 1, 0, 0);
    one.globalCompositeOperation = "source-in";
    one.fillStyle = colour;
    one.fillRect(0, 0, w, h);
    ctx.drawImage(scratch, 0, 0);
  };
  const p = s.picture;
  layer("#f00", (c) => {
    if (body) c.drawImage(body, p.left, p.top, p.width, p.height);
    else {
      c.translate(p.left, p.top);
      tracePolygon(c, BODY, p.width, p.height);
      c.fill();
    }
  });
  if (letters && s.hasLetters) layer("#0f0", (c) => c.drawImage(letters, s.title.left, s.title.top, s.title.width, s.title.height));
  layer("#00f", (c) => {
    c.translate(p.left + FACE[0] * p.width, p.top + FACE[1] * p.height);
    c.rotate(-0.5);
    c.scale(FACE[2] * p.width, FACE[3] * p.height);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.72, "#fff");
    g.addColorStop(1, "rgb(255 255 255 / 0)");
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
  });
  return true;
}
