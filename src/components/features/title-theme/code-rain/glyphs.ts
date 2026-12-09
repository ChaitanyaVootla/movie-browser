/**
 * The glyphs and their pre-rendered atlases. Half-width katakana (drawn
 * mirrored, as in the film), digits and a few symbols, in a system monospace
 * face (no font download). Every colour level of every glyph is baked once into
 * a canvas; the frame loop only copies rectangles out of it.
 */

/** Half-width katakana U+FF66..U+FF9D. */
export const KANA = Array.from({ length: 0xff9d - 0xff66 + 1 }, (_, i) => String.fromCharCode(0xff66 + i));
export const DIGITS = "0123456789".split("");
export const SYMBOLS = ['Z', ":", ".", '"', "=", "*", "+", "-", "<", ">"];

/** System faces that carry half-width katakana, monospace first. */
export const FONT_STACK =
  '"MS Gothic","Osaka-Mono","Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans Mono CJK JP","Noto Sans CJK JP","Noto Sans JP","Yu Gothic","Meiryo","Droid Sans Fallback",monospace';

/** The film's ramp: white-hot head, mint, phosphor green, down to near black. */
const RAMP: readonly [number, number, number, number][] = [
  // [brightness, r, g, b]
  [1.0, 0xe8, 0xff, 0xe8],
  [0.9, 0xb4, 0xff, 0xc6],
  [0.76, 0x5d, 0xff, 0x7f],
  [0.5, 0x26, 0xc8, 0x4e],
  [0.28, 0x15, 0x86, 0x32],
  [0.1, 0x0b, 0x3d, 0x1a],
];

export function rampColor(b: number): [number, number, number] {
  const v = Math.min(1, Math.max(0, b));
  for (let i = 0; i < RAMP.length - 1; i++) {
    const a = RAMP[i];
    const c = RAMP[i + 1];
    if (!a || !c) continue;
    if (v <= a[0] && v >= c[0]) {
      const t = (v - c[0]) / (a[0] - c[0]);
      return [
        Math.round(c[1] + (a[1] - c[1]) * t),
        Math.round(c[2] + (a[2] - c[2]) * t),
        Math.round(c[3] + (a[3] - c[3]) * t),
      ];
    }
  }
  const last = RAMP[RAMP.length - 1] ?? [0, 0, 0, 0];
  return [last[1], last[2], last[3]];
}

/** Brightness of each baked level, brightest first (level 0 = white-hot). */
export function levelBrightness(levels: number): number[] {
  const n = Math.max(2, levels);
  return Array.from({ length: n }, (_, i) => 1 - (i / (n - 1)) * 0.9);
}

/** The level index for a brightness (0..1), and the alpha that finishes the fade below the darkest level. */
export function levelFor(b: number, levels: number): number {
  const n = Math.max(2, levels);
  const i = Math.round(((1 - Math.min(1, Math.max(0.1, b))) / 0.9) * (n - 1));
  return Math.min(n - 1, Math.max(0, i));
}

export interface Atlas {
  canvas: HTMLCanvasElement;
  /**
   * What the frame loop copies from: the canvas at first, then an ImageBitmap of it
   * once ready (`toBitmap`). A canvas source costs Chrome a snapshot per drawImage;
   * an immutable bitmap does not (measured: several times cheaper per glyph).
   */
  image: CanvasImageSource;
  /** Source cell size in atlas pixels. */
  cellW: number;
  cellH: number;
  /** Drawn size in CSS px, and where the cell's top left sits relative to the glyph cell's top left. */
  drawW: number;
  drawH: number;
  offX: number;
  offY: number;
  glyphs: number;
  levels: number;
  /** Cells per atlas row. */
  perRow: number;
}

export interface Tone {
  /** Brightness on the ramp (1 = white-hot). */
  b: number;
  /** Glow radius in CSS px (0 = none). */
  glow: number;
  /** Draw the glow twice (a fuller bloom, for heads). */
  bloom?: boolean;
}

export interface AtlasSpec {
  /** The glyph cell (row pitch) and the glyph's box width, CSS px. */
  boxW: number;
  pitchY: number;
  /** Atlas pixels per CSS px. */
  scale: number;
  tones: readonly Tone[];
  chars: readonly string[];
  kanaCount: number;
}

/** The ramp as atlas tones, brightest first; the bright end carries a soft glow. */
export function rampTones(levels: number, softGlow: number): Tone[] {
  return levelBrightness(levels).map((b) => ({ b, glow: b > 0.5 ? softGlow * (b > 0.75 ? 1 : 0.7) : 0 }));
}

/**
 * Whether the system has a face with half-width katakana: two different kana
 * must not draw identically (a missing glyph draws the same box for both).
 */
export function hasKanaFont(): boolean {
  try {
    const c = document.createElement("canvas");
    c.width = 24;
    c.height = 24;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return false;
    const draw = (ch: string) => {
      ctx.clearRect(0, 0, 24, 24);
      ctx.fillStyle = "#fff";
      ctx.font = `20px ${FONT_STACK}`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillText(ch, 12, 12);
      return ctx.getImageData(0, 0, 24, 24).data;
    };
    const a = draw("ｱ");
    const b = draw("ｶ");
    let diff = 0;
    let ink = 0;
    for (let i = 3; i < a.length; i += 4) {
      if ((a[i] ?? 0) > 40) ink += 1;
      if (Math.abs((a[i] ?? 0) - (b[i] ?? 0)) > 40) diff += 1;
    }
    return ink > 8 && diff > 6;
  } catch (error: unknown) {
    void error;
    return false;
  }
}

/** The characters to bake, and how many of them (from the start) are katakana. */
export function glyphChars(kana: boolean): { chars: string[]; kanaCount: number; digits: number; symbols: number } {
  const k = kana ? KANA : [];
  return { chars: [...k, ...DIGITS, ...SYMBOLS], kanaCount: k.length, digits: DIGITS.length, symbols: SYMBOLS.length };
}

export function bakeAtlas(spec: AtlasSpec): Atlas | null {
  const maxGlow = spec.tones.reduce((m, t) => Math.max(m, t.glow), 0);
  const pad = Math.ceil(maxGlow * 1.6) + 1;
  const drawW = spec.boxW + pad * 2;
  const drawH = spec.pitchY + pad * 2;
  const cellW = Math.ceil(drawW * spec.scale);
  const cellH = Math.ceil(drawH * spec.scale);
  const total = spec.chars.length * spec.tones.length;
  const perRow = Math.max(1, Math.floor(4096 / cellW));
  const rowsNeeded = Math.ceil(total / perRow);
  if (rowsNeeded * cellH > 8192) return null;
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(perRow, total) * cellW;
  canvas.height = rowsNeeded * cellH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const fontPx = spec.pitchY * 0.98;
  ctx.font = `${fontPx * spec.scale}px ${FONT_STACK}`;
  // A hairline stroke in the fill colour: the film's glyphs are heavier than a UI face.
  ctx.lineWidth = Math.max(0.5, fontPx * 0.045) * spec.scale;
  ctx.lineJoin = "round";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  spec.tones.forEach((tone, li) => {
    const [r, g, bl] = rampColor(tone.b);
    const fill = `rgb(${r},${g},${bl})`;
    spec.chars.forEach((ch, gi) => {
      const idx = li * spec.chars.length + gi;
      const cx = (idx % perRow) * cellW + cellW / 2;
      const cy = Math.floor(idx / perRow) * cellH + cellH / 2;
      ctx.save();
      ctx.translate(cx, cy);
      if (gi < spec.kanaCount) ctx.scale(-1, 1);
      ctx.fillStyle = fill;
      if (tone.glow > 0) {
        ctx.shadowColor = tone.bloom ? "rgba(70,255,110,0.95)" : "rgba(60,255,100,0.55)";
        ctx.shadowBlur = tone.glow * spec.scale;
        ctx.fillText(ch, 0, 0);
        if (tone.bloom) ctx.fillText(ch, 0, 0);
        ctx.shadowBlur = 0;
        ctx.shadowColor = "transparent";
      }
      ctx.fillText(ch, 0, 0);
      ctx.strokeStyle = fill;
      ctx.strokeText(ch, 0, 0);
      ctx.restore();
    });
  });
  return {
    canvas,
    image: canvas,
    cellW,
    cellH,
    drawW,
    drawH,
    offX: -pad,
    offY: -pad,
    glyphs: spec.chars.length,
    levels: spec.tones.length,
    perRow,
  };
}

/** Source rectangle of glyph `g` at level `l`. */
export function cellOf(atlas: Atlas, g: number, l: number): [number, number] {
  const idx = l * atlas.glyphs + g;
  return [(idx % atlas.perRow) * atlas.cellW, Math.floor(idx / atlas.perRow) * atlas.cellH];
}

/** Swap an atlas's source to an ImageBitmap when the browser can make one. */
export function toBitmap(atlas: Atlas | null): void {
  if (!atlas || typeof createImageBitmap !== "function") return;
  createImageBitmap(atlas.canvas).then(
    (bmp) => {
      atlas.image = bmp;
    },
    (error: unknown) => {
      void error; // keep drawing from the canvas
    }
  );
}

/** Free an atlas's bitmap (the canvas goes with the garbage). */
export function releaseAtlas(atlas: Atlas | null): void {
  if (atlas && typeof ImageBitmap !== "undefined" && atlas.image instanceof ImageBitmap) atlas.image.close();
}
