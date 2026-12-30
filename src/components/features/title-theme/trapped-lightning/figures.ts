/** Paints the figures: a hot one glows, a cold one is white frost, and all of them lie behind the title. */
import { clamp } from "../kit/geometry";
import type { Box, Twig } from "./tree";

export interface Life {
  /** Seconds it grows. */
  grow: number;
  /** How bright, 0..1. */
  bright: number;
  /** Seconds as frost before it goes; Infinity = the old figure of the block, which stays. */
  stay: number;
  /** How much slower it cools than others. */
  slow?: number;
}
interface Figure extends Life {
  twigs: readonly Twig[];
  drawn: number;
  age: number;
  fine: HTMLCanvasElement;
  glow: HTMLCanvasElement;
  x: number;
  y: number;
}

const GLOW = 0.25;
const FADE_S = 2.6;
const sheet = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const soft = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

export class Figures {
  readonly list: Figure[] = [];
  private readonly mask: HTMLCanvasElement;
  private readonly w: number;
  private readonly h: number;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly box: Box,
    private readonly ratio: number,
    private readonly fold: number,
    toLetters: (x: number, y: number) => number,
    private readonly wide: number,
  ) {
    this.w = box.x1 - box.x0;
    this.h = box.y1 - box.y0;
    canvas.width = Math.round(this.w * ratio);
    canvas.height = Math.round(this.h * ratio);
    this.mask = sheet(this.w, this.h);
    const ctx = this.mask.getContext("2d");
    if (!ctx) return;
    const data = ctx.createImageData(this.mask.width, this.mask.height);
    for (let j = 0, i = 3; j < this.mask.height; j++) {
      for (let k = 0; k < this.mask.width; k++, i += 4) {
        const d = toLetters(box.x0 + k + 0.5, box.y0 + j + 0.5);
        data.data[i] = 255 * soft(-0.6, 1.6, d) * (0.55 + 0.45 * soft(1, 10, d));
      }
    }
    ctx.putImageData(data, 0, 0);
  }

  add(twigs: readonly Twig[], x: number, y: number, life: Life): void {
    const live = this.list.filter((f) => f.stay < Infinity);
    // Too many and nothing would be seen: the oldest go.
    for (const old of live.slice(0, Math.max(0, live.length - 5))) old.age = Math.max(old.age, old.grow + old.stay);
    this.list.push({ ...life, twigs, x, y, drawn: 0, age: 0, fine: sheet(this.w * this.ratio, this.h * this.ratio), glow: sheet(this.w * GLOW, this.h * GLOW) });
  }

  heat(f: Figure): number {
    const after = f.age - f.grow;
    return f.bright * (after < 0 ? 0.75 + 0.25 * Math.min(1, f.age / 0.06) : Math.exp((-after * 1.25) / (f.slow ?? 1)) * (1 - soft(2.6, 4 * (f.slow ?? 1), after)));
  }
  private frost(f: Figure): number {
    return f.stay === Infinity ? 1 : 1 - soft(f.stay, f.stay + FADE_S, f.age - f.grow);
  }

  /** True while one of them changes. */
  step(dt: number): boolean {
    let moves = false;
    for (const f of this.list) {
      f.age += dt;
      if (f.stay < Infinity || f.age < f.grow + 4 * (f.slow ?? 1) + 0.1) moves = true;
    }
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].age > this.list[i].grow + this.list[i].stay + FADE_S) this.list.splice(i, 1);
    return moves;
  }

  private extend(f: Figure): void {
    const until = f.grow <= 0 ? 1 : f.age / f.grow;
    if (f.drawn >= f.twigs.length) return;
    const [a, b] = [f.fine.getContext("2d"), f.glow.getContext("2d")];
    if (!a || !b) return;
    a.setTransform(this.ratio, 0, 0, this.ratio, -this.box.x0 * this.ratio, -this.box.y0 * this.ratio);
    b.setTransform(GLOW, 0, 0, GLOW, -this.box.x0 * GLOW, -this.box.y0 * GLOW);
    a.lineCap = b.lineCap = "round";
    b.globalCompositeOperation = "lighter";
    for (; f.drawn < f.twigs.length && f.twigs[f.drawn].at <= until; f.drawn++) {
      const t = f.twigs[f.drawn];
      for (const [ctx, width, color] of [
        [a, 0.55 + 3.1 * t.thick * this.wide, `rgba(236,247,255,${0.09 + 0.91 * Math.min(1, t.thick * 2.4)})`],
        [b, 5 + 22 * t.thick * this.wide, `rgba(62,146,255,${0.05 + 0.2 * t.thick})`],
      ] as const) {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(t.x0, t.y0);
        ctx.lineTo(t.x1, t.y1);
        ctx.stroke();
      }
    }
  }

  paint(): void {
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    const { width, height } = this.canvas;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    for (const f of this.list) {
      this.extend(f);
      const [heat, frost] = [this.heat(f), this.frost(f)];
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = clamp(heat + (f.stay === Infinity ? 0.55 : 0.1 * frost), 0, 1);
      ctx.drawImage(f.glow, 0, 0, width, height);
      ctx.globalAlpha = clamp(Math.max(heat * 1.2, frost * (f.stay === Infinity ? 0.8 : 0.7)), 0, 1);
      ctx.drawImage(f.fine, 0, 0, width, height);
      if (heat > 0.25) {
        ctx.globalAlpha = clamp(heat - 0.25, 0, 1) * 0.7;
        ctx.drawImage(f.fine, 0, 0, width, height);
      }
    }
    // The polished bottom of the block mirrors it, seen flat.
    ctx.globalCompositeOperation = "destination-in";
    ctx.globalAlpha = 1;
    ctx.drawImage(this.mask, 0, 0, width, height);
    const flat = this.fold * this.ratio;
    if (flat < 2) return;
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.5;
    ctx.setTransform(1, 0, 0, -1, 0, height);
    ctx.drawImage(this.canvas, 0, height * 0.45, width, height * 0.55 - flat, 0, 0, width, flat);
  }
}
