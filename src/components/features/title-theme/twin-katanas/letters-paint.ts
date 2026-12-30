/**
 * Draws the damaged letters over the title from its own pixels. The real logo stays where it is; only the letters that are
 * cut or shot are taken out of it (clip-path), so the title is never drawn twice.
 */
import { sizeCanvas, type Rect } from "../kit";
import { LETTERS, pieceNow, resting, type Damage } from "./letters";
import { paintPlaster, paintTape } from "./tape";

export interface LetterPainter {
  /** The logo element, where it lies, its letters' box, all in layer px, and a copy that can be drawn. */
  place: (logo: HTMLImageElement, box: Rect, ink: Rect, dpr: number) => void;
  draw: (list: readonly Damage[]) => void;
  /** Gives the title back as it was. */
  dispose: () => void;
}

interface Piece extends Rect {
  sheet: HTMLCanvasElement;
}

export function createLetterPainter(canvas: HTMLCanvasElement): LetterPainter {
  let logo: HTMLImageElement | null = null;
  let img: Rect | null = null;
  let ink: Rect | null = null;
  let ratio = 1;
  let ctx: CanvasRenderingContext2D | null = null;
  let cut = "";
  /** What is drawn already, while nothing in it moves. */
  let held = "";
  /** Each wounded letter's pieces, cut once: the upper or only one, and the lower one. */
  let pieces = new WeakMap<Damage, [Piece | null, Piece | null]>();
  const strips = new Map<string, HTMLCanvasElement | null>();

  const margin = () => (ink ? ink.height * 0.8 : 0);

  /** Takes these letters out of the real logo. */
  function takeOut(list: readonly Damage[]): void {
    if (!logo || !img || !ink) return;
    let next = "";
    if (list.length) {
      const px = (x: number, y: number) => `${x.toFixed(2)}px ${y.toFixed(2)}px`;
      const o = [px(-30, -30), px(img.width + 30, -30), px(img.width + 30, img.height + 30), px(-30, img.height + 30), px(-30, -30)];
      const [dx, dy] = [ink.left - img.left, ink.top - img.top];
      for (const d of list) {
        const p = LETTERS[d.letter].map(([x, y]) => px(dx + x * ink!.width, dy + y * ink!.height));
        o.push(...p, p[0], o[0]);
      }
      next = `polygon(evenodd, ${o.join(", ")})`;
    }
    if (next === cut) return;
    cut = next;
    logo.style.clipPath = next;
  }

  const trace = (c: CanvasRenderingContext2D, letter: number, i: Rect) => {
    c.beginPath();
    LETTERS[letter].forEach(([x, y]) => c.lineTo(x * i.width, y * i.height));
    c.closePath();
  };

  /** One side of the cut (or the whole letter) as a picture of its own, with the light on its fresh edge. */
  function cutPiece(d: Damage, side: -1 | 0 | 1): Piece | null {
    if (!logo || !ink) return null;
    const [xs, ys] = [0, 1].map((k) => LETTERS[d.letter].map((p) => p[k]));
    // On whole pixels, or the letter would go soft.
    const left = Math.floor(Math.min(...xs) * ink.width * ratio) / ratio;
    const top = Math.floor(Math.min(...ys) * ink.height * ratio) / ratio;
    const sheet = document.createElement("canvas");
    sheet.width = Math.ceil((Math.max(...xs) * ink.width - left) * ratio) + 1;
    sheet.height = Math.ceil((Math.max(...ys) * ink.height - top) * ratio) + 1;
    const c = sheet.getContext("2d");
    if (!c) return null;
    c.setTransform(ratio, 0, 0, ratio, -left * ratio, -top * ratio);
    c.save();
    trace(c, d.letter, ink);
    c.clip();
    const far = ink.height * 4;
    const n = { x: -d.dir.y, y: d.dir.x };
    if (side) {
      const s = side * (n.y < 0 ? -1 : 1);
      c.beginPath();
      c.moveTo(d.x - d.dir.x * far, d.y - d.dir.y * far);
      c.lineTo(d.x + d.dir.x * far, d.y + d.dir.y * far);
      c.lineTo(d.x + d.dir.x * far + n.x * far * s, d.y + d.dir.y * far + n.y * far * s);
      c.lineTo(d.x - d.dir.x * far + n.x * far * s, d.y - d.dir.y * far + n.y * far * s);
      c.closePath();
      c.clip();
    }
    c.imageSmoothingQuality = "high";
    c.drawImage(logo, 0, 0, ink.width, ink.height);
    c.restore();
    c.globalCompositeOperation = "source-atop";
    if (side) {
      const k = Math.max(1, ink.height * 0.018);
      const s = side * (n.y < 0 ? -1 : 1);
      // The lower piece shows bright metal, the upper one its dark underside.
      for (const [off, col, lw] of side > 0 ? ([[k * 0.6, "rgba(255,214,206,.95)", k * 1.2], [k * 2.2, "rgba(255,120,120,.35)", k * 2]] as const) : ([[k * 0.8, "rgba(24,2,8,.8)", k * 1.6]] as const)) {
        c.strokeStyle = col;
        c.lineWidth = lw;
        c.beginPath();
        c.moveTo(d.x - d.dir.x * far + n.x * off * s, d.y - d.dir.y * far + n.y * off * s);
        c.lineTo(d.x + d.dir.x * far + n.x * off * s, d.y + d.dir.y * far + n.y * off * s);
        c.stroke();
      }
    } else hole(c, d, ink.height);
    return { sheet, left, top, width: sheet.width / ratio, height: sheet.height / ratio };
  }

  /** Shot through: the metal bent back round a ragged hole, with cracks. */
  function hole(c: CanvasRenderingContext2D, d: Damage, h: number): void {
    const r = h * 0.095;
    const at = (i: number, k: number) => {
      const a = (i / 11) * Math.PI * 2;
      const w = r * k * (0.86 + 0.28 * Math.abs(Math.sin(i * 2.7 + d.seed * 20)));
      return [d.x + Math.cos(a) * w, d.y + Math.sin(a) * w] as const;
    };
    c.strokeStyle = "rgba(14,2,6,.75)";
    c.lineWidth = Math.max(0.8, h * 0.012);
    for (let i = 0; i < 5; i++) {
      const a = d.seed * 9 + i * 1.32;
      const l = r * (1.9 + 1.5 * Math.abs(Math.sin(i * 5.1 + d.seed * 31)));
      c.beginPath();
      c.moveTo(d.x + Math.cos(a) * r, d.y + Math.sin(a) * r);
      c.lineTo(d.x + Math.cos(a + 0.22) * l * 0.6, d.y + Math.sin(a + 0.22) * l * 0.6);
      c.lineTo(d.x + Math.cos(a + 0.08) * l, d.y + Math.sin(a + 0.08) * l);
      c.stroke();
    }
    const ring = (k: number, dx: number, dy: number, col: string) => {
      c.fillStyle = col;
      c.beginPath();
      for (let i = 0; i <= 11; i++) {
        const [x, y] = at(i % 11, k);
        c.lineTo(x + dx, y + dy);
      }
      c.fill();
    };
    ring(1.62, 0, h * 0.012, "rgba(20,2,8,.6)");
    ring(1.42, -h * 0.008, -h * 0.01, "rgba(214,222,226,.95)");
    ring(1.3, h * 0.012, h * 0.014, "rgba(92,98,106,.95)");
    c.globalCompositeOperation = "destination-out";
    ring(1, 0, 0, "#000");
  }

  function strip(kind: "tape" | "plaster", l: number, w: number, seed: number): HTMLCanvasElement | null {
    const key = `${kind}:${l.toFixed(1)}:${ratio}:${kind === "tape" ? seed.toFixed(4) : ""}`;
    let made = strips.get(key);
    if (made === undefined) {
      if (strips.size > 8) strips.clear();
      made = kind === "tape" ? paintTape(l, w, ratio, seed) : paintPlaster(l, w, ratio);
      strips.set(key, made);
    }
    return made;
  }

  /** The strip goes on from one end to the other; when it lets go it turns and drops. */
  function stick(c: CanvasRenderingContext2D, d: Damage, on: number, fall: number, h: number): void {
    if (on <= 0) return;
    const across = Math.atan2(d.dir.y, d.dir.x) + (d.dir.x < 0 ? -1 : 1) * (d.kind === "hole" ? 0.5 : 1.18);
    const turns = d.tape === "cross" ? [across - 0.62, across + 0.6] : [across + (d.seed - 0.5) * 0.24];
    turns.forEach((turn, i) => {
      const kind = d.tape === "plaster" ? "plaster" : "tape";
      const small = d.kind === "hole" ? 0.76 : 1;
      const l = h * small * (kind === "plaster" ? 0.86 : d.tape === "cross" ? 0.74 : 0.8);
      const w = h * (kind === "plaster" ? 0.29 * small : d.tape === "cross" ? 0.15 : 0.2);
      const img = strip(kind, l, w, (d.seed + i * 0.37) % 1);
      const k = d.tape === "cross" ? Math.min(1, Math.max(0, on * 2 - i)) : on;
      if (!img || k <= 0) return;
      c.save();
      c.translate(d.x + fall * h * 0.12, d.y + fall * fall * h * 1.1);
      c.rotate(turn + fall * 1.1);
      c.globalAlpha = 1 - fall * fall;
      c.scale(1, 1 - fall * 0.35);
      const lift = 1 - k;
      c.save();
      c.beginPath();
      c.rect(-l / 2 - 4, -w, (l + 8) * k, w * 2);
      c.clip();
      c.shadowColor = "rgba(0,0,0,.55)";
      c.shadowBlur = (2 + lift * 8) * ratio;
      c.shadowOffsetY = (1.2 + lift * 5) * ratio;
      c.drawImage(img, -l / 2, -w / 2, l, w);
      c.restore();
      c.restore();
    });
  }

  return {
    place(nextLogo, box, nextInk, dpr) {
      if (logo && logo !== nextLogo) logo.style.clipPath = "";
      logo = nextLogo;
      img = box;
      ink = nextInk;
      cut = "";
      const m = margin();
      const sized = sizeCanvas(canvas, ink.width + m * 2, ink.height + m * 2, dpr);
      if (!sized) return;
      ctx = sized.ctx;
      ratio = canvas.width / (ink.width + m * 2);
      canvas.style.transform = `translate(${ink.left - m}px,${ink.top - m}px)`;
      pieces = new WeakMap();
      held = "";
      strips.clear();
    },
    draw(list) {
      if (!ctx || !ink) return;
      const still = list.every(resting) ? `${list.map((d) => `${d.letter}:${d.seed}`).join()}|` : "";
      if (still && still === held) return;
      held = still;
      const m = margin();
      const { height: h } = ink;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const put = (p: Piece | null) => p && ctx?.drawImage(p.sheet, p.left, p.top, p.width, p.height);
      for (const d of list) {
        const p = pieceNow(d);
        let made = pieces.get(d);
        if (!made) pieces.set(d, (made = d.kind === "hole" ? [cutPiece(d, 0), null] : [cutPiece(d, -1), cutPiece(d, 1)]));
        ctx.setTransform(ratio, 0, 0, ratio, (m + p.shake) * ratio, (m + p.shake * 0.4) * ratio);
        if (d.kind === "hole") put(made[0]);
        else {
          put(made[1]);
          const n = { x: -d.dir.y, y: d.dir.x };
          const s = n.y < 0 ? 1 : -1;
          ctx.save();
          ctx.translate(d.dir.x * p.along * h + n.x * p.gap * s, d.dir.y * p.along * h + n.y * p.gap * s);
          // It tips over the lower end of the cut.
          const tip = { x: d.x + d.dir.x * h * 0.3, y: d.y + d.dir.y * h * 0.3 };
          ctx.translate(tip.x, tip.y);
          ctx.rotate(p.turn);
          ctx.translate(-tip.x, -tip.y);
          put(made[0]);
          ctx.restore();
        }
        stick(ctx, d, p.tape, p.fall, h);
      }
      takeOut(list);
    },
    dispose() {
      if (logo) logo.style.clipPath = "";
      strips.clear();
    },
  };
}
