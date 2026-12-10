/**
 * The diary's handwriting: a flowing cursive made of our own loops, arches
 * and ovals. It is driven by a short line of text of ours (word lengths, which
 * letters climb or hang, where an i is dotted or a t crossed), but it spells
 * nothing: no letter has its real shape, so no word can be read.
 *
 * Pure: points in book-local CSS px, each with a nib width and the time (s)
 * at which the invisible pen reaches it. Hand speed follows the 2/3 power law
 * (slower round the turns, quicker on the straights), with short pen lifts
 * between words and for the dots and crossbars at the end of a word.
 */

export type Rng = () => number;

/** Mulberry32: small, seeded, deterministic. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * What the diary "says". Our own short lines in the spirit of the scene (a
 * diary that answers whoever writes in it); never quotes. They only shape the
 * loops: the writing itself is unreadable.
 */
export const OWN_LINES: readonly string[] = [
  "Is someone there?",
  "I can feel you reading.",
  "The castle is quiet tonight.",
  "Write to me.",
  "It has been so long.",
  "Do not close the book.",
];
export const REPLY_LINES: readonly string[] = [
  "I hear you. Go on.",
  "Your hand is unsteady.",
  "I keep every word.",
  "Write again. I am still here.",
  "Your secret is safe in me.",
  "Nobody listens like I do.",
];

export interface PenStroke {
  x: number[];
  y: number[];
  /** Nib width, CSS px. */
  w: number[];
  /** Seconds from the start of the script. */
  t: number[];
}

export interface Script {
  strokes: PenStroke[];
  duration: number;
  /** Bounding box of every point. */
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface Pt {
  x: number;
  y: number;
}

/** One pen path before width and timing (word-local: baseline y = 0, up is negative). */
type Path = Pt[];

const ASC_TALL = 2.35;
const DESC_DEEP = 1.45;

function cycle(out: Path, x0: number, peak: number, B: number, adv: number): number {
  const n = Math.max(8, Math.ceil((Math.abs(peak) * 2 + adv) / 0.45));
  for (let i = 1; i <= n; i++) {
    const f = (i / n) * Math.PI * 2;
    out.push({ x: x0 + (adv * f) / (Math.PI * 2) + B * Math.sin(f), y: (peak * (1 - Math.cos(f))) / 2 });
  }
  return x0 + adv;
}

function quad(out: Path, p0: Pt, c: Pt, p1: Pt): void {
  const n = Math.max(4, Math.ceil((Math.hypot(c.x - p0.x, c.y - p0.y) + Math.hypot(p1.x - c.x, p1.y - c.y)) / 0.45));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push({ x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y });
  }
}

/** A closed oval written the way a hand writes an a or an o, then down to the baseline. */
function oval(out: Path, x0: number, xh: number, adv: number): number {
  const cx = x0 + adv * 0.46;
  const cy = -xh * 0.5;
  const rx = adv * 0.34;
  const ry = xh * 0.48;
  const th0 = -Math.PI / 2 + 0.55;
  const start = { x: cx + rx * Math.cos(th0), y: cy + ry * Math.sin(th0) };
  const last = out[out.length - 1] ?? { x: x0, y: 0 };
  quad(out, last, { x: x0 + adv * 0.5, y: -xh * 0.15 }, start);
  const sweep = Math.PI * 2 + 0.3;
  const n = Math.max(12, Math.ceil(((rx + ry) * Math.PI) / 0.45));
  for (let i = 1; i <= n; i++) {
    const th = th0 - (sweep * i) / n;
    out.push({ x: cx + rx * Math.cos(th), y: cy + ry * Math.sin(th) });
  }
  const e = out[out.length - 1] ?? start;
  quad(out, e, { x: x0 + adv * 0.86, y: -xh * 0.05 }, { x: x0 + adv, y: 0 });
  return x0 + adv;
}

/** Letters in rough English frequency: what a scrambled letter is drawn from. */
const TEXTURE = "eeeettaaoonniisshhrrdlluucmwfgypbvk";

/** A different letter's shape for `ch` at `idx` (never its own). */
export function scrambled(ch: string, idx: number, salt: number): string {
  const code = ch.charCodeAt(0);
  let k = (Math.imul(code, 2654435761) ^ Math.imul(idx + 1, 40503) ^ salt) >>> 0;
  for (let n = 0; n < 4; n++) {
    const pick = TEXTURE[k % TEXTURE.length] ?? "n";
    if (pick !== ch) return pick;
    k = (Math.imul(k, 1103515245) + 12345) >>> 0;
  }
  return ch === "n" ? "e" : "n";
}

interface WordShape {
  paths: Path[];
  /** Pen-up marks made after the word (dots, crossbars, stops). */
  marks: Path[];
  width: number;
}

/** One word of loops, word-local. */
export function wordShape(word: string, xh: number, rng: Rng): WordShape {
  const main: Path = [];
  const marks: Path[] = [];
  const j = (k: number) => 1 + (rng() - 0.5) * k;
  // Lead-in: a short upstroke from below left.
  main.push({ x: -xh * 0.35, y: xh * 0.12 });
  let x = 0;
  main.push({ x, y: 0 });
  const small = (k = 1) => {
    x = cycle(main, x, -xh * j(0.2) * k, xh * 0.02 * j(2), xh * 0.62 * j(0.25));
  };
  const tall = (loop = true) => {
    const adv = xh * 0.78 * j(0.2);
    x = cycle(main, x, -xh * ASC_TALL * j(0.16), loop ? adv * 0.34 * j(0.2) : adv * 0.04, adv);
  };
  const deep = () => {
    const adv = xh * 0.72 * j(0.2);
    x = cycle(main, x, xh * DESC_DEEP * j(0.16), adv * 0.33 * j(0.2), adv);
  };
  const eLoop = () => {
    const adv = xh * 0.58 * j(0.2);
    x = cycle(main, x, -xh * 0.88 * j(0.15), adv * 0.32, adv);
  };
  const ov = () => {
    x = oval(main, x, xh * j(0.12), xh * 0.95 * j(0.15));
  };
  const dotAt = (dx: number, dy: number) => {
    marks.push([
      { x: dx, y: dy },
      { x: dx + xh * 0.18, y: dy - xh * 0.1 },
    ]);
  };
  const letters = word.replace(/[^A-Za-z'.,!?]/g, "");
  // Every letter is written as some OTHER letter's loops (picked by a per-word shuffle, weighted
  // like English so the texture stays natural): no word can be read, not even a short one.
  const salt = Math.floor(rng() * 9973);
  let first = true;
  let idx = 0;
  for (const ch of letters) {
    const real = ch.toLowerCase();
    const lower = /[a-z]/.test(real) ? scrambled(real, idx++, salt) : real;
    if (first && ch !== lower) {
      // A capital: one big flourished loop.
      const adv = xh * 1.15 * j(0.15);
      x = cycle(main, x, -xh * 2.7 * j(0.1), adv * 0.42, adv);
      first = false;
      continue;
    }
    first = false;
    const at = x;
    switch (lower) {
      case "a":
      case "o":
        ov();
        break;
      case "d":
        ov();
        tall();
        break;
      case "g":
      case "q":
        ov();
        deep();
        break;
      case "b":
      case "h":
      case "k":
        tall();
        small(0.85);
        break;
      case "l":
        tall();
        break;
      case "t":
        tall(false);
        marks.push([
          { x: at - xh * 0.2, y: -xh * 1.28 },
          { x: at + xh * 0.85, y: -xh * 1.42 },
        ]);
        break;
      case "f":
        tall();
        deep();
        break;
      case "e":
      case "s":
        eLoop();
        break;
      case "i":
        small();
        dotAt(at + xh * 0.45, -xh * 1.65);
        break;
      case "j":
        deep();
        dotAt(at + xh * 0.4, -xh * 1.6);
        break;
      case "m":
      case "w":
        small();
        small();
        small();
        break;
      case "n":
      case "u":
      case "x":
        small();
        small();
        break;
      case "p":
        deep();
        small(0.9);
        break;
      case "y":
      case "z":
        small();
        deep();
        break;
      case "'":
        dotAt(at + xh * 0.1, -xh * 1.9);
        break;
      case ".":
        dotAt(at + xh * 0.3, -xh * 0.05);
        break;
      case ",":
        marks.push([
          { x: at + xh * 0.3, y: 0 },
          { x: at + xh * 0.1, y: xh * 0.45 },
        ]);
        break;
      case "!":
      case "?":
        marks.push([
          { x: at + xh * 0.4, y: -xh * 1.9 },
          { x: at + xh * 0.3, y: -xh * 0.55 },
        ]);
        dotAt(at + xh * 0.25, -xh * 0.05);
        break;
      default:
        small();
    }
  }
  // Exit: a short tail up and to the right.
  const last = main[main.length - 1] ?? { x, y: 0 };
  quad(main, last, { x: x + xh * 0.25, y: 0 }, { x: x + xh * 0.45, y: -xh * 0.35 });
  return { paths: [main], marks, width: x + xh * 0.45 };
}

export interface ScriptBox {
  left: number;
  top: number;
  width: number;
}

export interface ScriptOptions {
  /** x-height, CSS px. */
  xh: number;
  maxLines: number;
  /** Nib width of a plain stroke, CSS px. */
  nib: number;
}

function circumradius(a: Pt, b: Pt, c: Pt): number {
  const ab = Math.hypot(b.x - a.x, b.y - a.y);
  const bc = Math.hypot(c.x - b.x, c.y - b.y);
  const ca = Math.hypot(a.x - c.x, a.y - c.y);
  const cross = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  return cross < 1e-9 ? Infinity : (ab * bc * ca) / (2 * cross);
}

/** Widths (downstrokes heavier, tapered ends) and times (2/3 power law) for one pen path. */
function timeStroke(path: Path, t0: number, opts: ScriptOptions, rng: Rng): PenStroke {
  const K = 44 * Math.pow(opts.xh / 5, 2 / 3);
  const n = path.length;
  let total = 0;
  for (let i = 1; i < n; i++) {
    const a = path[i - 1];
    const b = path[i];
    if (a && b) total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const s: PenStroke = { x: [], y: [], w: [], t: [] };
  let t = t0;
  let along = 0;
  const wobble = 0.9 + rng() * 0.2;
  for (let i = 0; i < n; i++) {
    const p = path[i];
    if (!p) continue;
    const prev = path[i - 1] ?? p;
    const next = path[i + 1] ?? p;
    const ds = Math.hypot(p.x - prev.x, p.y - prev.y);
    along += ds;
    const R = Math.min(60, Math.max(0.35, circumradius(prev, p, next)));
    if (i > 0) t += ds / (K * Math.cbrt(R));
    const down = ds > 1e-6 ? Math.max(0, Math.min(1, (p.y - prev.y) / ds)) : 0;
    const taper = Math.min(1, 0.45 + Math.min(along, total - along) / 1.6);
    s.x.push(p.x);
    s.y.push(p.y);
    s.w.push(opts.nib * (0.62 + 0.85 * down) * taper * wobble);
    s.t.push(t);
  }
  return s;
}

/**
 * Lays `text` out as handwriting from the top-left of `box`, wrapping into at
 * most `maxLines` lines (words that do not fit are dropped).
 */
export function writeScript(text: string, box: ScriptBox, opts: ScriptOptions, rng: Rng): Script {
  const { xh } = opts;
  const words = text.split(/\s+/).filter(Boolean);
  const slant = 0.26 + rng() * 0.1;
  const lineGap = xh * 3.1;
  const slope = (rng() - 0.5) * 0.03;
  let line = 0;
  let x = box.left;
  let baseline = box.top + xh * ASC_TALL + xh * 0.2;
  const strokes: PenStroke[] = [];
  let t = 0;
  let last: Pt | null = null;
  const place = (path: Path, ox: number, oy: number): Path =>
    path.map((p) => ({ x: ox + p.x - p.y * slant, y: oy + p.y + (ox + p.x - box.left) * slope }));
  for (let wi = 0; wi < words.length; wi++) {
    const shape = wordShape(words[wi] ?? "", xh * (0.94 + rng() * 0.12), rng);
    if (x > box.left && x + shape.width > box.left + box.width) {
      line++;
      if (line >= opts.maxLines) break;
      x = box.left + (rng() - 0.2) * xh * 0.6;
      baseline += lineGap * (0.96 + rng() * 0.08);
    }
    if (x === box.left && shape.width > box.width) break;
    const oy = baseline + Math.sin(wi * 1.7 + rng()) * xh * 0.14;
    for (const path of [...shape.paths, ...shape.marks]) {
      const placed = place(path, x + xh * 0.35, oy);
      const first = placed[0];
      if (!first) continue;
      // Pen lift: a short pause, longer for a longer reach.
      if (last) t += 0.07 + Math.hypot(first.x - last.x, first.y - last.y) / 160 + rng() * 0.05;
      const st = timeStroke(placed, t, opts, rng);
      strokes.push(st);
      t = st.t[st.t.length - 1] ?? t;
      last = placed[placed.length - 1] ?? first;
    }
    x += shape.width + xh * (0.9 + rng() * 0.35);
  }
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const s of strokes) {
    for (let i = 0; i < s.x.length; i++) {
      const px = s.x[i] ?? 0;
      const py = s.y[i] ?? 0;
      left = Math.min(left, px);
      right = Math.max(right, px);
      top = Math.min(top, py);
      bottom = Math.max(bottom, py);
    }
  }
  return { strokes, duration: t, left, top, right, bottom };
}
