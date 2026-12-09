/**
 * The digital rain as a pure simulation. A layer is a fixed grid of glyph
 * cells (the code is always there); streams are bright heads that walk down a
 * column ONE WHOLE CELL per tick, writing a fresh glyph as they go, with a tail
 * of lit cells behind them that falls off in brightness. Lit glyphs change in
 * place now and then. Nothing here touches the DOM; the random source is
 * injected, so it is deterministic under test.
 */

export type Random = () => number;

export interface Stream {
  col: number;
  /** Row the head is on (may be above the grid while it enters, or past the bottom as the tail leaves). */
  head: number;
  /** Last row it writes; past it the head goes dark and the tail runs out. */
  end: number;
  /** Ms per cell at normal time. */
  tick: number;
  tail: number;
  /** One stream in about 12: head and first glyphs near white, faster. */
  bright: boolean;
  acc: number;
  /** Local time rate: 1 = normal, 0.2 = inside the bullet-time bubble. */
  rate: number;
  /** Déjà vu: frozen until this sim time, then the last `replay` cells repeat exactly. */
  frozenUntil: number;
  replay: number;
}

export interface Layer {
  cols: number;
  rows: number;
  /** Glyph index per cell, column-major (col * rows + row). */
  glyphs: Uint8Array;
  /** Mutation lock per column (sim ms): déjà vu repeats must stay exact. */
  lockUntil: Float64Array;
  /** Next sim time a free column may start a stream. */
  nextSpawn: Float64Array;
  streams: Stream[];
}

export interface LayerTuning {
  /** Range of ms per cell (normal streams). */
  tickMin: number;
  tickMax: number;
  tailMin: number;
  tailMax: number;
  /** Share of bright streams. */
  brightShare: number;
}

export const NEAR_TUNING: LayerTuning = { tickMin: 45, tickMax: 140, tailMin: 8, tailMax: 28, brightShare: 1 / 12 };
/** The far layer: slower (x0.6), shorter-looking tails at its smaller scale. */
export const FAR_TUNING: LayerTuning = { tickMin: 75, tickMax: 233, tailMin: 8, tailMax: 24, brightShare: 0 };

/** Lit glyphs change in place at this rate (per second): about 2% a frame at 60 fps. */
export const MUTATE_PER_S = 1.2;
export const DEJA_VU_FREEZE_MS = 250;
export const DEJA_VU_CELLS = 6;

/** Glyph picker: katakana mostly, digits often, a few symbols. */
export function pickGlyph(random: Random, kana: number, digits: number, symbols: number): number {
  const total = kana + digits + symbols;
  if (total <= 0) return 0;
  const u = random();
  // Weights by kind, not by count: the film is mostly katakana.
  const wk = kana > 0 ? 0.7 : 0;
  const wd = digits > 0 ? 0.22 : 0;
  const ws = symbols > 0 ? 0.08 : 0;
  const sum = wk + wd + ws;
  const v = u * sum;
  const r = random();
  if (v < wk) return Math.floor(r * kana);
  if (v < wk + wd) return kana + Math.floor(r * digits);
  return kana + digits + Math.floor(r * symbols);
}

export interface GlyphSet {
  kana: number;
  digits: number;
  symbols: number;
}

export function createLayer(cols: number, rows: number, set: GlyphSet, random: Random): Layer {
  const c = Math.max(0, Math.floor(cols));
  const r = Math.max(0, Math.floor(rows));
  const glyphs = new Uint8Array(c * r);
  for (let i = 0; i < glyphs.length; i++) glyphs[i] = pickGlyph(random, set.kana, set.digits, set.symbols);
  return {
    cols: c,
    rows: r,
    glyphs,
    lockUntil: new Float64Array(c),
    nextSpawn: new Float64Array(c),
    streams: [],
  };
}

function between(random: Random, a: number, b: number): number {
  return a + (b - a) * random();
}

export interface SpawnOptions {
  /** Start the head at the top (load-in) rather than sometimes mid-screen. */
  fromTop?: boolean;
}

export function spawnStream(
  layer: Layer,
  col: number,
  tuning: LayerTuning,
  random: Random,
  opts: SpawnOptions = {}
): Stream {
  const bright = random() < tuning.brightShare;
  const tick = bright ? between(random, tuning.tickMin, tuning.tickMin + (tuning.tickMax - tuning.tickMin) * 0.3) : between(random, tuning.tickMin, tuning.tickMax);
  const tail = Math.round(between(random, tuning.tailMin, tuning.tailMax));
  // Most enter from the top; some appear mid-screen, as in the film.
  const midStart = !opts.fromTop && random() < 0.22;
  const head = midStart ? Math.floor(random() * layer.rows * 0.5) : -Math.floor(random() * 3);
  // Most run off the bottom; some stop partway and their tail runs out there.
  const end = random() < 0.3 ? Math.floor(between(random, layer.rows * 0.45, layer.rows)) : layer.rows - 1;
  const s: Stream = { col, head, end: Math.max(head + 3, end), tick, tail, bright, acc: 0, rate: 1, frozenUntil: 0, replay: 0 };
  layer.streams.push(s);
  return s;
}

/** A stream is finished once its whole tail (stretched by `stretch` while scrolling) has passed its last row. */
export function streamDone(s: Stream, stretch = 1): boolean {
  return s.head - s.tail * stretch > s.end + 1;
}

/** Whether a column can take a new stream: its latest one's tail top has cleared the first rows. */
export function columnFree(layer: Layer, col: number, gap = 4): boolean {
  for (const s of layer.streams) {
    if (s.col !== col) continue;
    if (s.head - s.tail < gap) return false;
  }
  return true;
}

/**
 * Advance one stream by `dt` sim ms at time scale `scale` (scroll boost x
 * global speed). Each whole tick moves the head down exactly one cell and, while
 * it is on its rows, writes a new glyph there (not while replaying a déjà vu).
 * Returns how many cells it stepped.
 */
export function stepStream(layer: Layer, s: Stream, dt: number, scale: number, now: number, set: GlyphSet, random: Random): number {
  if (now < s.frozenUntil) return 0;
  s.acc += dt * scale * s.rate;
  let steps = 0;
  // Slow frames catch up at most 3 cells: a jump of more reads as a glitch.
  while (s.acc >= s.tick && steps < 3) {
    s.acc -= s.tick;
    s.head += 1;
    steps += 1;
    if (s.head >= 0 && s.head < layer.rows && s.head <= s.end) {
      if (s.replay > 0) {
        s.replay -= 1;
      } else {
        layer.glyphs[s.col * layer.rows + s.head] = pickGlyph(random, set.kana, set.digits, set.symbols);
      }
    }
  }
  if (s.acc > s.tick) s.acc = s.tick;
  return steps;
}

/**
 * Lit glyphs (not heads) change in place: each with probability
 * 1 - exp(-MUTATE_PER_S * dt) this frame. Columns replaying a déjà vu are left alone.
 */
export function mutate(layer: Layer, dtMs: number, now: number, set: GlyphSet, random: Random): number {
  const p = 1 - Math.exp((-MUTATE_PER_S * dtMs) / 1000);
  let changed = 0;
  for (const s of layer.streams) {
    if (now < (layer.lockUntil[s.col] ?? 0)) continue;
    const top = Math.max(0, s.head - s.tail);
    const bottom = Math.min(layer.rows - 1, s.end, s.head - 1);
    for (let r = top; r <= bottom; r++) {
      if (random() < p) {
        layer.glyphs[s.col * layer.rows + r] = pickGlyph(random, set.kana, set.digits, set.symbols);
        changed += 1;
      }
    }
  }
  return changed;
}

/**
 * Déjà vu: the stream freezes for a beat, then its head jumps back and walks
 * its last few cells again, writing exactly the glyphs that were there.
 */
export function dejaVu(layer: Layer, s: Stream, now: number): void {
  const back = Math.min(DEJA_VU_CELLS, Math.max(0, s.head));
  s.frozenUntil = now + DEJA_VU_FREEZE_MS;
  s.head -= back;
  s.replay = back;
  s.acc = 0;
  layer.lockUntil[s.col] = now + DEJA_VU_FREEZE_MS + s.tick * (back + s.tail) + 200;
}

/**
 * Brightness of the cell `d` cells behind the head (0 = the head), 0..1.
 * Bright for the first three glyphs, then falling off fast (a curve, not a line).
 * Cells past the stream's last row (d counted from a dark head) still fade out.
 */
export function tailBrightness(d: number, tail: number, bright: boolean): number {
  if (d < 0 || d > tail) return 0;
  if (d === 0) return 1;
  if (bright && d <= 4) return 0.97 - d * 0.03;
  if (d <= 3) return 0.86 - (d - 1) * 0.06;
  const u = (d - 3) / Math.max(1, tail - 3);
  return 0.74 * Math.pow(1 - Math.min(1, u), 1.25);
}

/** Bullet-time: the rate a stream eases toward when its head is `dist` px from the pointer. */
export function bubbleRate(dist: number, inner = 140, outer = 220, slow = 0.2): number {
  if (dist <= inner) return slow;
  if (dist >= outer) return 1;
  const t = (dist - inner) / (outer - inner);
  const s = t * t * (3 - 2 * t);
  return slow + (1 - slow) * s;
}

/** The bubble's brightening at `dist` px (1 inside, 0 outside), same shape. */
export function bubbleGlow(dist: number, inner = 140, outer = 220): number {
  return 1 - bubbleRate(dist, inner, outer, 0);
}

/** Ripple radius at `t` ms after the click (ease-out cubic, 0..maxR over `dur`). */
export function rippleRadius(t: number, maxR = 320, dur = 700): number {
  const u = Math.min(1, Math.max(0, t / dur));
  return maxR * (1 - Math.pow(1 - u, 3));
}

/** When (ms after the click) the ripple reaches distance `d`, or Infinity if it never does. */
export function rippleArrival(d: number, maxR = 320, dur = 700): number {
  if (d < 0) return 0;
  if (d >= maxR) return Infinity;
  return dur * (1 - Math.cbrt(1 - d / maxR));
}

/** Small deterministic PRNG (the reduced-motion still is the same every visit). */
export function rng(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
