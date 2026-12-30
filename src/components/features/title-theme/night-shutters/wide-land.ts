/**
 * Wide pages (from about 1500 px): the still begins right of the middle and the page fades its left edge into the dark,
 * so an empty strip stands between a prop and the picture. This paints the picture's own place on to the left, under the
 * prop's canvas: folded there and back between the still's edge and the first person, or a piece of it that melts into the
 * edge; softer and darker towards us, and over the faded edge the picture itself. Painted once per size. Narrower pages
 * get nothing at all, not even a canvas.
 */
import { clamp, type Rect } from "../kit/geometry";
import { fadeIn } from "../kit/link";
import { backdropPoint, measureBackdrop, measureLogo, prefersReducedMotion, watchHeroLayout } from "../kit/hero-dom";
import { heroContent } from "../kit/surface/measure";

export interface WideHero {
  width: number;
  height: number;
  /** The title. */
  logo: Rect;
  /** The whole still, css px on the hero. */
  still: Rect;
}

export interface WideLandSpec {
  /** Part of the still's file name: with another still nothing is painted. */
  picture: string;
  /** Css px where our own thing ends. */
  end(hero: WideHero): number;
  /** The piece of the still that goes on, shares of its width: nobody may stand in it. Without one only the picture's own faded edge comes back. */
  piece?: readonly [number, number];
  /** So much of the piece melts into what stands right of it. 0 = it is folded there and back instead: for a piece that begins at 0 and has nothing striking at the edge, which would stand there twice, face to face. */
  melt?: number;
  /** It comes in over so many css px left of `end`, under the prop [120]. */
  under?: number;
  /** Its light beside our thing, 1 = as bright as the picture [0.5]. */
  dim?: number;
  /** Css px it is blurred by there [6]. */
  soft?: number;
  /** All of that softness so many css px left of the still's edge [at `end`]: where thin things would stand there twice. */
  softBy?: number;
  /** Paints more of the picture's own into the strip, css px of the hero. */
  more?(ctx: CanvasRenderingContext2D, hero: WideHero, end: number): void;
}

interface Source {
  readonly el: CanvasImageSource;
  readonly width: number;
  readonly height: number;
}

/** Nothing below this left edge of the still (a page of 1440 px has 480), all of it 100 px further. */
const FROM = 500;
/** The picture itself, over its faded left edge: whole up to here and gone there, shares of its width. */
const OVER = [0.1, 0.36] as const;
/** The page's own fade at the hero's foot, a share of its height. */
const FOOT = 0.22;
const NAV = 64;

/** 0 = there is no strip, 1 = all of the land. */
export const stripOf = (still: Rect, end: number): number => clamp((still.left - FROM) / 100, 0, 1) * clamp((still.left + OVER[0] * still.width - end) / 60, 0, 1);

/** The pieces from the still's edge to `from`: where each stands, and whether it is mirrored. Each lies `melt` px over the one right of it. */
export function piecesOf(left: number, wide: number, melt: number, from: number): { x: number; mirrored: boolean }[] {
  const out: { x: number; mirrored: boolean }[] = [];
  const step = wide - melt;
  for (let n = 0; left - n * step > from && n < 12; n++) out.push({ x: left - (n + 1) * step, mirrored: !melt && n % 2 === 0 });
  return out;
}

const RAMP = Array.from({ length: 11 }, (_, i) => i / 10);
/** A gradient from `a` to `b` whose strength goes from 0 to `most` without a kink at either end. */
function ramp(ctx: CanvasRenderingContext2D, line: [number, number, number, number], rgb: string, most: number): CanvasGradient {
  const g = ctx.createLinearGradient(...line);
  for (const t of RAMP) g.addColorStop(t, `rgb(${rgb} / ${(most * t * t * (3 - 2 * t)).toFixed(4)})`);
  return g;
}

/** The still's piece again and again from its left edge to `from`. */
function layPieces(ctx: CanvasRenderingContext2D, img: Source, still: Rect, [u0, u1]: readonly [number, number], melts: number, from: number, ratio: number): void {
  const piece = (u1 - u0) * still.width;
  const melt = melts * piece;
  const { height } = ctx.canvas;
  const one = document.createElement("canvas");
  [one.width, one.height] = [Math.ceil(piece * ratio), height];
  const o = one.getContext("2d");
  if (!o) return;
  o.imageSmoothingQuality = "high";
  o.drawImage(img.el, u0 * img.width, 0, (u1 - u0) * img.width, img.height, 0, still.top * ratio, one.width, still.height * ratio);
  if (melt) {
    o.globalCompositeOperation = "destination-in";
    o.fillStyle = ramp(o, [one.width, 0, one.width - melt * ratio, 0], "0 0 0", 1);
    o.fillRect(0, 0, one.width, one.height);
  }
  for (const { x, mirrored } of piecesOf(still.left, piece, melt, from)) {
    ctx.save();
    ctx.translate(mirrored ? x + piece : x, 0);
    ctx.scale(mirrored ? -1 : 1, 1);
    // Half a px more, or a hair of light stands between two pieces.
    ctx.drawImage(one, -0.5, 0, piece + 1, height / ratio);
    ctx.restore();
  }
}

function paint(canvas: HTMLCanvasElement, img: Source, hero: WideHero, spec: WideLandSpec, base: string, much: number): void {
  const { still, height } = hero;
  const end = spec.end(hero);
  const from = Math.max(0, end - (spec.under ?? 120));
  const until = still.left + OVER[1] * still.width;
  const wide = until - from;
  const ratio = Math.min(window.devicePixelRatio || 1, Math.max(1, img.width / still.width));
  canvas.width = Math.round(wide * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = `${wide}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const own = () => ctx.setTransform(ratio, 0, 0, ratio, -from * ratio, 0);
  own();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img.el, still.left, still.top, still.width, still.height);
  if (spec.piece) layPieces(ctx, img, still, spec.piece, spec.melt ?? 0, from, ratio);
  spec.more?.(ctx, hero, end);
  // Where our thing nearly reaches the still there is no way to grow dark on.
  const far = Math.max(1, still.left - end);
  const less = clamp((still.left - end) / 160, 0, 1);
  const soft = (spec.soft ?? 6) * less;
  const blurred = soft > 0 && "filter" in ctx ? document.createElement("canvas") : null;
  const b = blurred?.getContext("2d");
  if (blurred && b) {
    [blurred.width, blurred.height] = [canvas.width, canvas.height];
    b.filter = `blur(${soft * ratio}px)`;
    b.drawImage(canvas, 0, 0);
    b.filter = "none";
    b.setTransform(ratio, 0, 0, ratio, -from * ratio, 0);
    b.globalCompositeOperation = "destination-in";
    b.fillStyle = ramp(b, [still.left, 0, still.left - Math.min(far, spec.softBy ?? far), 0], "0 0 0", 1);
    b.fillRect(from, 0, wide, height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(blurred, 0, 0);
    own();
  }
  const fill = (style: CanvasGradient | string, mode: GlobalCompositeOperation = "source-over") => {
    ctx.globalCompositeOperation = mode;
    ctx.fillStyle = style;
    // Past the edges, or a hair of the picture stays in the last row of points.
    ctx.fillRect(from - 2, -2, wide + 4, height + 4);
  };
  fill(ramp(ctx, [still.left, 0, still.left - far, 0], base, (1 - (spec.dim ?? 0.5)) * less));
  // What the page lays over its picture: the shade under the navbar, the fades at the left and at the foot.
  fill(ramp(ctx, [0, NAV, 0, 0], base, 0.25));
  fill(ramp(ctx, [still.left + OVER[0] * still.width, 0, until, 0], "0 0 0", 1), "destination-out");
  fill(ramp(ctx, [end, 0, from, 0], "0 0 0", 1), "destination-out");
  fill(ramp(ctx, [0, height * (1 - FOOT), 0, height], "0 0 0", 1), "destination-out");
  if (much < 1) fill(`rgb(0 0 0 / ${much})`, "destination-in");
}

/** For a prop that lays its own version of the whole still over it: the land from that one, and its canvas. */
export interface OwnStill {
  readonly picture: HTMLCanvasElement;
  made(canvas: HTMLCanvasElement): void;
}

/** Keeps the land under the prop's canvas while the hero is wide. Returns the cleanup. */
export function runWideLand(section: HTMLElement, look: string, spec: WideLandSpec, own?: OwnStill): () => void {
  let canvas: HTMLCanvasElement | null = null;
  let was = "";
  const drop = () => {
    canvas?.remove();
    canvas = null;
    was = "";
  };
  const fit = () => {
    const box = section.getBoundingClientRect();
    const home = heroContent(section);
    const b = measureBackdrop(section, box);
    const logo = measureLogo(section, box);
    if (!home || !b || !logo || window.innerWidth < 1400 || !(b.img.currentSrc || b.img.src).includes(spec.picture)) return drop();
    const [a, z] = [backdropPoint(b, 0, 0), backdropPoint(b, 1, 1)];
    const hero: WideHero = { width: box.width, height: box.height, logo, still: { left: a.x, top: a.y, width: z.x - a.x, height: z.y - a.y } };
    const much = stripOf(hero.still, spec.end(hero));
    if (much <= 0) return drop();
    const at = home.getBoundingClientRect();
    const [left, top] = [box.left - at.left + Math.max(0, spec.end(hero) - (spec.under ?? 120)), box.top - at.top];
    const now = JSON.stringify([hero, much, left, top, window.devicePixelRatio, b.img.currentSrc]);
    if (now === was) return;
    was = now;
    const first = !canvas;
    canvas ??= document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = look;
    canvas.style.left = `${left}px`;
    canvas.style.top = `${top}px`;
    paint(canvas, own ? { el: own.picture, width: own.picture.width, height: own.picture.height } : { el: b.img, width: b.img.naturalWidth, height: b.img.naturalHeight }, hero, spec, getComputedStyle(section).getPropertyValue("--hero-base-rgb").trim() || "0 0 0", much);
    // First in the text layer: under the prop's own canvas.
    if (first) home.prepend(canvas);
    own?.made(canvas);
    if (first && !prefersReducedMotion()) fadeIn(canvas);
  };
  fit();
  const stop = watchHeroLayout(section, fit);
  return () => {
    stop();
    drop();
  };
}
