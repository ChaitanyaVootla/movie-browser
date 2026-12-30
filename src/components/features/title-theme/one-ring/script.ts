/**
 * The fire-writing round the Ring: our own flowing script, drawn once into a
 * strip that wraps the band seamlessly. It is invented letterforms in the
 * manner of an elvish pen hand (stems, open bows, accents riding above,
 * looping joins), never the film's inscription and never readable text.
 *
 * A broad nib is simulated by stroking each path at a row of offsets along the
 * nib's edge, which gives the thick-thin of a real calligraphic pen. The strip
 * is packed as a two-channel texture: R = the sharp letters, G = a soft glow
 * of them (the heat bleeding under the metal).
 */

import { PAINTED_ONCE } from "../kit/link";

export const SCRIPT_WIDTH = 1024;
export const SCRIPT_HEIGHT = 64;

/** Small deterministic PRNG (mulberry32), so the writing is the same on every visit. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Metrics {
  base: number;
  xh: number;
  asc: number;
  desc: number;
  tehta: number;
}

/** The accent riding above the line (tehta): dots, a stroke, a curl or a wave. */
function tehta(p: Path2D, tx: number, ty: number, r: () => number): void {
  const tk = r();
  if (tk < 0.24) {
    for (let i = -1; i <= 1; i++) {
      p.moveTo(tx + i * 3.2 + 0.6, ty + Math.abs(i) * 1.2);
      p.arc(tx + i * 3.2, ty + Math.abs(i) * 1.2, 0.6, 0, Math.PI * 2);
    }
  } else if (tk < 0.44) {
    p.moveTo(tx - 2.5, ty + 2.5);
    p.lineTo(tx + 2.5, ty - 2.5);
  } else if (tk < 0.68) {
    p.moveTo(tx + 3, ty - 2);
    p.bezierCurveTo(tx - 4, ty - 4, tx - 4, ty + 3, tx + 2, ty + 2.5);
  } else {
    p.moveTo(tx - 4, ty + 1);
    p.bezierCurveTo(tx - 2, ty - 3, tx + 1, ty + 3, tx + 4, ty - 1);
  }
}

/**
 * One letter's strokes, drawn from x0; returns its right edge (where a join may
 * start). Five invented families, so no run of letters settles into a Latin look.
 */
function glyph(p: Path2D, x0: number, m: Metrics, r: () => number): number {
  const kind = r();
  const mid = (m.xh + m.base) / 2;
  let w: number;
  if (kind < 0.32) {
    // A stem (tall, long or short) with one or two open bows hung off it.
    w = 14 + r() * 6;
    const sx = x0 + 2;
    const sk = r();
    if (sk < 0.4) {
      p.moveTo(sx - 1, m.asc + 2);
      p.quadraticCurveTo(sx + 1.5, (m.asc + m.base) / 2, sx, m.base);
    } else if (sk < 0.75) {
      p.moveTo(sx, m.xh);
      p.quadraticCurveTo(sx - 1.5, (m.xh + m.desc) / 2, sx + 1, m.desc - 1);
    }
    const bows = r() < 0.35 ? 2 : 1;
    let x = sx;
    for (let b = 0; b < bows; b++) {
      const bw = (w - 3) / bows;
      // Some bows hang from the top, some sit on the line.
      const up = r() < 0.5;
      const top = up ? m.xh : mid;
      p.moveTo(x, top + 1);
      p.bezierCurveTo(x + bw * 0.4, top - 4, x + bw * 1.15, top + 2, x + bw, (top + m.base) / 2 + 1);
      p.bezierCurveTo(x + bw * 0.9, m.base + 1.5, x + bw * 0.25, m.base + 1, x + 1, m.base - (up ? 1 : 3));
      x += bw;
    }
  } else if (kind < 0.5) {
    // A long S-hook falling through the line and curling back.
    w = 11 + r() * 4;
    p.moveTo(x0 + w, m.xh - 1);
    p.bezierCurveTo(x0 + 1, m.xh - 4, x0 + 1, mid + 2, x0 + w * 0.55, mid + 2);
    p.bezierCurveTo(x0 + w + 2, mid + 3, x0 + w, m.desc, x0 + w * 0.35, m.desc - 2);
    p.quadraticCurveTo(x0, m.desc - 4, x0 + 2, m.desc - 8);
  } else if (kind < 0.68) {
    // An arch whose foot hooks back under itself.
    w = 15 + r() * 5;
    p.moveTo(x0 + 1, m.base);
    p.bezierCurveTo(x0 + 1, m.xh - 5, x0 + w, m.xh - 5, x0 + w - 1, mid + 2);
    p.bezierCurveTo(x0 + w - 2, m.base + 5, x0 + w * 0.45, m.base + 6, x0 + w * 0.5, m.base + 1);
  } else if (kind < 0.86) {
    // A tall open curve with a tail swept out to the left at the foot.
    w = 12 + r() * 4;
    p.moveTo(x0 + w * 0.2, m.asc + 4);
    p.bezierCurveTo(x0 + w * 1.3, m.asc + 2, x0 + w * 1.1, m.base, x0 + w * 0.45, m.base);
    p.quadraticCurveTo(x0 - 2, m.base + 1, x0 + 1, m.base + 5);
  } else {
    // A double wave on the line.
    w = 18 + r() * 4;
    p.moveTo(x0, mid);
    p.bezierCurveTo(x0 + w * 0.15, m.base + 3, x0 + w * 0.4, m.base + 3, x0 + w * 0.5, mid - 1);
    p.bezierCurveTo(x0 + w * 0.6, m.base + 3, x0 + w * 0.85, m.base + 3, x0 + w, m.xh);
  }
  if (r() < 0.72) tehta(p, x0 + w * (0.3 + r() * 0.4), m.tehta + (r() - 0.5) * 3, r);
  return x0 + w;
}

/** The flowing join to the next letter: a swash along the line that sometimes dips below it. */
function join(p: Path2D, from: number, to: number, m: Metrics, r: () => number): void {
  if (r() < 0.35) return;
  const dip = r() < 0.3;
  p.moveTo(from - 2, m.base - 1);
  if (dip) {
    p.bezierCurveTo(from + 4, m.base + 9, to - 6, m.base + 8, to, m.base - 2);
  } else {
    p.bezierCurveTo(from + 3, m.base + 2.5, to - 4, m.base + 1, to + 1, m.base - 3);
  }
}

/** Builds the script path for the whole circumference (repeated at ±width so it wraps). */
export function buildScriptPath(seed = 1954): { path: Path2D; width: number } {
  const r = rng(seed);
  const H = SCRIPT_HEIGHT;
  const m: Metrics = { base: H * 0.64, xh: H * 0.44, asc: H * 0.2, desc: H * 0.86, tehta: H * 0.3 };
  const p = new Path2D();
  let x = 6;
  while (x < SCRIPT_WIDTH - 30) {
    const right = glyph(p, x, m, r);
    // A word gap now and then; otherwise a join to the next letter.
    const gap = r() < 0.16 ? 14 + r() * 8 : 3 + r() * 3;
    if (gap < 10 && right + gap < SCRIPT_WIDTH - 30) join(p, right, right + gap + 2, m, r);
    x = right + gap;
  }
  return { path: p, width: SCRIPT_WIDTH };
}

/** Strokes the path with a broad nib: a row of thin strokes along the nib's edge. */
function strokeNib(ctx: CanvasRenderingContext2D, path: Path2D, nib: number, angle: number): void {
  const steps = 9;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  for (let i = 0; i < steps; i++) {
    const k = (i / (steps - 1) - 0.5) * nib;
    for (const shift of [-SCRIPT_WIDTH, 0, SCRIPT_WIDTH]) {
      // Forward slant of a running hand: the top leans right.
      ctx.setTransform(1, 0, -0.22, 1, shift + k * dx + 0.22 * SCRIPT_HEIGHT * 0.64, k * dy);
      ctx.stroke(path);
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/**
 * The strip as RG8 bytes (R sharp letters, G glow), or null when canvas 2D is
 * unavailable. Runs once per mount; a few ms.
 */
export function renderScript(seed = 1954): Uint8Array | null {
  const W = SCRIPT_WIDTH;
  const H = SCRIPT_HEIGHT;
  const sharp = document.createElement("canvas");
  sharp.width = W;
  sharp.height = H;
  const sc = sharp.getContext("2d", PAINTED_ONCE);
  if (!sc) return null;
  const { path } = buildScriptPath(seed);
  sc.fillStyle = "#000";
  sc.fillRect(0, 0, W, H);
  sc.strokeStyle = "#fff";
  sc.lineCap = "round";
  sc.lineJoin = "round";
  sc.lineWidth = 0.9;
  strokeNib(sc, path, 3.6, (-38 * Math.PI) / 180);

  const glow = document.createElement("canvas");
  glow.width = W;
  glow.height = H;
  const gc = glow.getContext("2d", PAINTED_ONCE);
  if (!gc) return null;
  gc.fillStyle = "#000";
  gc.fillRect(0, 0, W, H);
  // A soft glow: blur where canvas filters exist, else a ring of faint offset copies.
  const hasFilter: boolean = typeof Reflect.get(gc, "filter") === "string";
  if (hasFilter) {
    gc.filter = "blur(3px)";
    for (const shift of [-W, 0, W]) gc.drawImage(sharp, shift, 0);
    gc.filter = "none";
    gc.globalCompositeOperation = "lighter";
    gc.globalAlpha = 0.6;
    gc.filter = "blur(1.2px)";
    for (const shift of [-W, 0, W]) gc.drawImage(sharp, shift, 0);
    gc.filter = "none";
  } else {
    gc.globalCompositeOperation = "lighter";
    gc.globalAlpha = 0.12;
    for (let a = 0; a < 12; a++) {
      const ox = Math.cos((a / 12) * Math.PI * 2) * 2.5;
      const oy = Math.sin((a / 12) * Math.PI * 2) * 2.5;
      for (const shift of [-W, 0, W]) gc.drawImage(sharp, shift + ox, oy);
    }
  }

  const s = sc.getImageData(0, 0, W, H).data;
  const g = gc.getImageData(0, 0, W, H).data;
  const out = new Uint8Array(W * H * 2);
  for (let i = 0, j = 0; i < s.length; i += 4, j += 2) {
    out[j] = s[i] ?? 0;
    out[j + 1] = Math.min(255, (g[i] ?? 0) * 1.6);
  }
  return out;
}
