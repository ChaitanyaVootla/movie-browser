/**
 * The Matrix hero: the digital rain falling in the dark beside the title, over
 * a live-action still. Streams step down one whole cell per tick (45-140 ms),
 * a white-hot head writing glyphs that fade through phosphor green; lit glyphs
 * change in place; a far layer falls slower and softer behind.
 *
 * Interaction:
 * - pointer = bullet time: streams near it slow to a crawl and their glyphs go
 *   mint-white; they fall back to speed when it leaves;
 * - click / tap on empty hero space = the bullet ripple: one ring spreads, the
 *   glyphs it crosses flash and jolt sideways, then settle;
 * - scroll speeds the rain up (tails stretch) as the layer fades away;
 * - every 20-40 s, by itself: déjà vu (one stream freezes, then repeats its last
 *   six cells exactly).
 * Phone: tap = ripple, and the streams near the tap stay slowed for a second.
 *
 * Cost model: one 2D canvas (at most 1.5x device pixels), every glyph a copy
 * out of a baked atlas; 30 fps at rest, 60 fps only while a ripple runs or the
 * page scrolls; the far layer is drawn to a half-size buffer (soft and cheap);
 * no layout reads in the frame loop or the handlers (the hero is measured on
 * resize); stops off screen, in a hidden tab, once scrolled away, and at the
 * governor's level 3 (a still frame); level 2 = near layer only, half the
 * streams, no bloom.
 */

import { drawBubbleField, drawGrid, drawRippleRing, type DrawState, type Grid, type Ripple } from "./draw";
import { buildMask, columnWeights, parseFocal, type Box, type Ellipse } from "./field";
import { bakeAtlas, glyphChars, hasKanaFont, rampTones, releaseAtlas, toBitmap, type Atlas } from "./glyphs";
import type { CodeRainParams } from "./params";
import {
  FAR_TUNING,
  NEAR_TUNING,
  bubbleRate,
  columnFree,
  createLayer,
  dejaVu,
  mutate,
  rng,
  spawnStream,
  stepStream,
  streamDone,
  type GlyphSet,
  type LayerTuning,
  type Random,
} from "./rain";
import { exclusionsFor, isPinnedStill, lensesFor } from "./still";

const PHONE = 768;
const FRAME_MS = 1000 / 60;
/** At rest it runs at the film's own 24 fps. */
const AMBIENT_MS = 1000 / 24;
/** The far layer's buffer is redrawn at most this often (it is soft and slow). */
const FAR_REDRAW_MS = 80;
/** No canvas commits until the page has been still this long. */
const SCROLL_QUIET_MS = 140;
const LOAD_MS = 1200;
const TAP_SLOW_MS = 1000;
const CONTROLS = "a, button, input, select, textarea, label, [role=button], [role=link], [role=dialog]";

export interface CodeRainParts {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** The prop's own layer (covers the hero's content layer). */
  layer: HTMLElement;
  params: CodeRainParams;
  reducedMotion: boolean;
}

interface CodeRainDebug {
  frames: number;
  workMs: number;
  simMs: number;
  drawMs: number;
  cells: number;
  streams: number;
  far: number;
  near: number;
  mode: string;
  ripples: number;
  dejaVu: number;
  lenses: number;
  kana: boolean;
}

interface LayerState extends Grid {
  tuning: LayerTuning;
  weights: Float32Array;
  /** Streams wanted alive at once. */
  target: number;
  /** Load-in: when each column may first start (sim ms), or -1 for "not in the first wave". */
  firstAt: Float64Array;
}

function relBox(el: Element | null, origin: DOMRect): Box | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return null;
  return { left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height };
}

/** Text runs and controls in the hero's column, except the logo: their union. */
function restBox(column: Element | null, logo: Element | null, origin: DOMRect): Box | null {
  if (!column) return null;
  let l = Infinity;
  let t = Infinity;
  let r = -Infinity;
  let b = -Infinity;
  const take = (rect: DOMRect) => {
    if (rect.width < 1 || rect.height < 1) return;
    l = Math.min(l, rect.left);
    t = Math.min(t, rect.top);
    r = Math.max(r, rect.right);
    b = Math.max(b, rect.bottom);
  };
  const walker = document.createTreeWalker(column, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim() || logo?.contains(node)) continue;
    if (node.parentElement?.closest("[data-code-rain]")) continue;
    range.selectNodeContents(node);
    for (const rect of Array.from(range.getClientRects())) take(rect);
  }
  for (const el of Array.from(column.querySelectorAll("a, button, img, svg"))) {
    if (logo?.contains(el) || el.closest("[data-code-rain]")) continue;
    take(el.getBoundingClientRect());
  }
  if (!Number.isFinite(l)) return null;
  return { left: l - origin.left, top: t - origin.top, width: r - l, height: b - t };
}

export function runCodeRain({ canvas, ctx, layer, params, reducedMotion }: CodeRainParts): () => void {
  let disposed = false;
  const debug: CodeRainDebug | null =
    process.env.NODE_ENV !== "production"
      ? { frames: 0, workMs: 0, simMs: 0, drawMs: 0, cells: 0, streams: 0, far: 0, near: 0, mode: "", ripples: 0, dejaVu: 0, lenses: 0, kana: false }
      : null;
  if (debug) (window as Window & { __codeRain?: CodeRainDebug }).__codeRain = debug;

  const hero = layer.closest<HTMLElement>("[data-hero-root]") ?? layer.parentElement ?? layer;
  const article = layer.closest<HTMLElement>("[data-title-theme]");
  const kana = hasKanaFont();
  const glyphInfo = glyphChars(kana);
  const set: GlyphSet = { kana: glyphInfo.kanaCount, digits: glyphInfo.digits, symbols: glyphInfo.symbols };
  if (debug) debug.kana = kana;
  const random: Random = reducedMotion ? rng(603) : Math.random;

  // Cached geometry (CSS px).
  let width = 0;
  let height = 0;
  let originX = 0;
  let originY = 0;
  let scale = 1;
  let phone = false;
  let quality = 0;

  let near: LayerState | null = null;
  let far: LayerState | null = null;
  let lenses: { ellipse: Ellipse; grid: LayerState }[] = [];
  let nearBody: Atlas | null = null;
  let nearHead: Atlas | null = null;
  let farBody: Atlas | null = null;
  let atlasKey = "";
  const farCanvas = document.createElement("canvas");
  const farCtx = farCanvas.getContext("2d");
  let farDrawnAt = -1e9;
  let farCells = 0;

  // Time.
  let sim = 0; // sim ms since start
  let running = false;
  let raf = 0;
  let lastFrame = 0;
  let lastTick = 0;
  let nextDejaVu = 20000 + Math.random() * 20000;

  // Pointer (client coords).
  let clientX = 0;
  let clientY = 0;
  let pointerOn = false;
  let bubbleK = 0;
  let touchUntil = 0;
  let touchX = 0;
  let touchY = 0;
  let touchDownAt = 0;
  let touchOnControl = false;
  let ripple: Ripple | null = null;
  /** Where the bubble last was (it eases out there after the pointer leaves). */
  let lastSlow: { x: number; y: number } | null = null;

  let fadeAlpha = 1;
  let scrolledAt = -1e9;
  let onScreen = true;

  function readQuality(): number {
    const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) ? n : 0;
  }

  /**
   * The scroll fade is the canvas element's opacity (a compositor-only change, no
   * redraw), so it tracks the scroll even while drawing is paused for it.
   */
  let shownOpacity = "";
  function applyFade(scroll: number) {
    fadeAlpha = scrollFade(scroll);
    const o = fadeAlpha >= 0.995 ? "" : fadeAlpha.toFixed(2);
    if (o !== shownOpacity) {
      shownOpacity = o;
      canvas.style.opacity = o;
    }
  }

  function scrollFade(scroll: number): number {
    const span = Math.max(260, height * 0.8);
    const u = Math.min(1, Math.max(0, scroll / span));
    return 1 - u * u * (3 - 2 * u);
  }

  /** 1 at rest, up to 1.8 over the first 200px of scroll. */
  function scrollBoost(scroll: number): number {
    const u = Math.min(1, Math.max(0, scroll / 200));
    return 1 + 0.8 * u * u * (3 - 2 * u);
  }

  function makeLayer(pitchX: number, pitchY: number, tuning: LayerTuning, spec: Parameters<typeof buildMask>[4], share: number): LayerState {
    const cols = Math.max(1, Math.floor(width / pitchX));
    const rows = Math.max(1, Math.ceil(height / pitchY));
    const mask = buildMask(cols, rows, pitchX, pitchY, spec);
    const weights = columnWeights(mask, cols, rows);
    let sum = 0;
    for (let c = 0; c < cols; c++) sum += weights[c] ?? 0;
    const lay = createLayer(cols, rows, set, random);
    const firstAt = new Float64Array(cols).fill(-1);
    // The first wave starts from the top, left columns first, over LOAD_MS.
    let maxCol = 0;
    for (let c = 0; c < cols; c++) if ((weights[c] ?? 0) > 0.02) maxCol = c;
    for (let c = 0; c < cols; c++) {
      const w = weights[c] ?? 0;
      if (w <= 0.02 || random() > Math.min(1, w * share * params.density * 1.1)) continue;
      firstAt[c] = (c / Math.max(1, maxCol)) * LOAD_MS * (0.55 + 0.45 * random());
    }
    return { layer: lay, pitchX, pitchY, mask, tuning, weights, target: sum * share * params.density, firstAt };
  }

  function measure() {
    const rect = layer.getBoundingClientRect();
    width = Math.round(rect.width);
    height = Math.round(rect.height);
    originX = rect.left + window.scrollX;
    originY = rect.top + window.scrollY;
    phone = window.innerWidth < PHONE;
    const imgEl =
      Array.from(hero.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).find(
        (img) => img.getBoundingClientRect().width > 0
      ) ?? null;
    const image = relBox(imgEl, rect);
    const pinned = isPinnedStill(imgEl?.currentSrc || imgEl?.src);
    const focal = parseFocal(imgEl?.style.objectPosition);
    const logoEl = hero.querySelector('[data-testid="hero-logo"]');
    const logoImg = logoEl?.querySelector("img");
    const logo = relBox(logoImg && logoImg.getBoundingClientRect().width > 0 ? logoImg : logoEl, rect);
    const rest = restBox(layer.parentElement, logoEl, rect);
    const holds = [logo, rest].filter((b): b is Box => b !== null);
    const spec = {
      width,
      height,
      phone,
      full: params.full,
      reach: params.reach,
      holds,
      exclusions: phone ? [] : exclusionsFor(image, focal, pinned),
    };
    const pitchX = phone ? 13 : 16;
    const pitchY = pitchX * 1.15;
    const cheap = quality >= 2;
    near = makeLayer(pitchX, pitchY, NEAR_TUNING, spec, (phone ? 0.8 : 0.95) * (cheap ? 0.5 : 1));
    far = phone || cheap ? null : makeLayer(pitchX * 0.6, pitchY * 0.6, FAR_TUNING, spec, 0.3);
    // The shades reflect the rain: desktop, the pinned still, uncropped.
    lenses = [];
    if (!phone && !cheap && params.reflection && pinned && imgEl && image) {
      for (const e of lensesFor(image, imgEl.naturalWidth, imgEl.naturalHeight)) {
        const p = Math.max(3.2, e.rx / 4.5);
        const cols = Math.max(2, Math.round((e.rx * 2) / p));
        const rows = Math.max(3, Math.round((e.ry * 2) / (p * 1.15)));
        const lay = createLayer(cols, rows, set, random);
        lenses.push({
          ellipse: e,
          grid: {
            layer: lay,
            pitchX: p,
            pitchY: p * 1.15,
            mask: new Float32Array(cols * rows).fill(1),
            tuning: { ...NEAR_TUNING, tailMin: 3, tailMax: 6, brightShare: 0 },
            weights: new Float32Array(cols).fill(1),
            target: 2,
            firstAt: new Float64Array(cols).fill(-1),
          },
        });
      }
    }
    if (debug) debug.lenses = lenses.length;
    bake(pitchX, pitchY);
    resizeCanvas();
  }

  function bake(pitchX: number, pitchY: number) {
    const s = Math.min(window.devicePixelRatio || 1, quality >= 2 ? 1 : 1.5);
    const key = `${pitchX}|${s}|${quality >= 2 ? 1 : 0}`;
    if (key === atlasKey) return;
    atlasKey = key;
    releaseAtlas(nearBody);
    releaseAtlas(nearHead);
    releaseAtlas(farBody);
    const boxW = pitchY * 0.92 * 0.66;
    const chars = glyphInfo.chars;
    const kanaCount = glyphInfo.kanaCount;
    nearBody = bakeAtlas({ boxW, pitchY, scale: s, tones: rampTones(10, 2.2), chars, kanaCount });
    nearHead =
      quality >= 2
        ? null
        : bakeAtlas({
            boxW,
            pitchY,
            scale: s,
            tones: [
              { b: 1, glow: 6, bloom: true },
              { b: 0.95, glow: 4, bloom: true },
            ],
            chars,
            kanaCount,
          });
    // The far layer is drawn into a half-size buffer, at 0.6 of the size.
    farBody =
      quality >= 2
        ? null
        : bakeAtlas({ boxW: boxW * 0.6, pitchY: pitchY * 0.6, scale: s * 0.5, tones: rampTones(6, 0), chars, kanaCount });
    toBitmap(nearBody);
    toBitmap(nearHead);
    toBitmap(farBody);
  }

  function resizeCanvas() {
    scale = Math.min(window.devicePixelRatio || 1, quality >= 2 ? 1 : 1.5);
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const fw = Math.max(1, Math.round(w / 2));
    const fh = Math.max(1, Math.round(h / 2));
    if (farCanvas.width !== fw || farCanvas.height !== fh) {
      farCanvas.width = fw;
      farCanvas.height = fh;
    }
  }

  /** Pointer in canvas space, or null when it is not over the hero. */
  function pointerInCanvas(): { x: number; y: number } | null {
    if (!pointerOn) return null;
    const x = clientX + window.scrollX - originX;
    const y = clientY + window.scrollY - originY;
    if (x < -40 || x > width + 40 || y < -40 || y > height + 40) return null;
    return { x, y };
  }

  function spawn(state: LayerState, now: number, maxPerFrame: number) {
    const lay = state.layer;
    let made = 0;
    // The first wave (load-in): each chosen column at its time, from the top.
    if (now < LOAD_MS + 50) {
      for (let c = 0; c < lay.cols; c++) {
        const at = state.firstAt[c] ?? -1;
        if (at < 0 || at > now) continue;
        state.firstAt[c] = -1;
        spawnStream(lay, c, state.tuning, random, { fromTop: true });
        lay.nextSpawn[c] = now + 600 + random() * 1800;
      }
      return;
    }
    if (lay.streams.length >= state.target) return;
    // Weighted pick among columns that are free and due.
    let total = 0;
    for (let c = 0; c < lay.cols; c++) {
      if ((lay.nextSpawn[c] ?? 0) > now) continue;
      total += state.weights[c] ?? 0;
    }
    while (made < maxPerFrame && total > 0.001 && lay.streams.length < state.target) {
      let pick = random() * total;
      let col = -1;
      for (let c = 0; c < lay.cols; c++) {
        if ((lay.nextSpawn[c] ?? 0) > now) continue;
        pick -= state.weights[c] ?? 0;
        if (pick <= 0) {
          col = c;
          break;
        }
      }
      if (col < 0) break;
      total -= state.weights[col] ?? 0;
      lay.nextSpawn[col] = now + 250 + random() * 1500;
      if (!columnFree(lay, col)) continue;
      spawnStream(lay, col, state.tuning, random);
      made += 1;
    }
  }

  function advance(state: LayerState, dt: number, now: number, speed: number, slowAt: { x: number; y: number } | null, stretch: number) {
    const lay = state.layer;
    for (const s of lay.streams) {
      if (slowAt) {
        const hx = (s.col + 0.5) * state.pitchX;
        const hy = (Math.max(0, Math.min(lay.rows - 1, s.head)) + 0.5) * state.pitchY;
        const target = 1 - (1 - bubbleRate(Math.hypot(hx - slowAt.x, hy - slowAt.y))) * bubbleK;
        const tau = target < s.rate ? 70 : 130;
        s.rate += (target - s.rate) * (1 - Math.exp(-dt / tau));
      } else if (s.rate !== 1) {
        // Back to speed over about 400 ms.
        s.rate += (1 - s.rate) * (1 - Math.exp(-dt / 130));
        if (Math.abs(1 - s.rate) < 0.01) s.rate = 1;
      }
      stepStream(lay, s, dt, speed, now, set, random);
    }
    lay.streams = lay.streams.filter((s) => !streamDone(s, stretch));
  }

  function simulate(dt: number, motion: boolean) {
    sim += dt;
    const scroll = window.scrollY;
    const speed = params.speed * scrollBoost(scroll);
    const stretch = 1 + 0.5 * Math.min(1, scroll / 200);
    // The bubble: the mouse over the hero, or (phone) the last tap for a second.
    const p = pointerInCanvas();
    const now = performance.now();
    let slowAt: { x: number; y: number } | null = p;
    if (!slowAt && now < touchUntil) {
      slowAt = { x: touchX + window.scrollX - originX, y: touchY + window.scrollY - originY };
    }
    const kTarget = slowAt ? 1 : 0;
    bubbleK += (kTarget - bubbleK) * (1 - Math.exp(-dt / (kTarget > bubbleK ? 90 : 160)));
    if (!slowAt && bubbleK > 0.01) slowAt = lastSlow;
    if (slowAt) lastSlow = slowAt;
    for (const state of [near, far]) {
      if (!state) continue;
      spawn(state, sim, motion ? 2 : 50);
      advance(state, dt, sim, speed, bubbleK > 0.01 ? slowAt : null, stretch);
      if (motion) mutate(state.layer, dt, sim, set, random);
    }
    for (const l of lenses) {
      spawn(l.grid, sim, 1);
      advance(l.grid, dt, sim, speed * 0.8, null, 1);
      if (motion) mutate(l.grid.layer, dt, sim, set, random);
    }
    if (ripple) {
      ripple.age += dt;
      if (ripple.age > 1200) ripple = null;
    }
    // Déjà vu, rarely, by itself.
    if (motion && near && sim >= nextDejaVu) {
      nextDejaVu = sim + 20000 + random() * 20000;
      const lay = near.layer;
      const candidates = lay.streams.filter(
        (s) =>
          !s.bright &&
          s.head > 8 &&
          s.head < Math.min(s.end, lay.rows - 2) &&
          (near?.mask[s.col * lay.rows + s.head] ?? 0) > 0.5
      );
      const s = candidates[Math.floor(random() * candidates.length)];
      if (s) {
        dejaVu(lay, s, sim);
        if (debug) debug.dejaVu += 1;
      }
    }
  }
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (fadeAlpha <= 0.003 || !near || !nearBody) return;
    const cheap = quality >= 2;
    const st: DrawState = {
      alpha: 1,
      stretch: 1 + 0.5 * Math.min(1, window.scrollY / 200),
      bubble: lastSlow && bubbleK > 0.01 ? { x: lastSlow.x, y: lastSlow.y, k: bubbleK } : null,
      ripple,
      bloom: !cheap,
    };
    let cells = 0;
    if (far && farBody && farCtx) {
      const nowMs = performance.now();
      if (nowMs - farDrawnAt >= FAR_REDRAW_MS - 2) {
        farDrawnAt = nowMs;
        farCtx.setTransform(1, 0, 0, 1, 0, 0);
        farCtx.clearRect(0, 0, farCanvas.width, farCanvas.height);
        farCtx.setTransform(scale / 2, 0, 0, scale / 2, 0, 0);
        farCells = drawGrid(farCtx, far, farBody, null, { ...st, alpha: 1, ripple: null }, 1);
        farCtx.globalAlpha = 1;
        cells += farCells;
      }
      if (debug) debug.far = farCells;
      if (farCells > 0) {
        ctx.globalAlpha = 0.42;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(farCanvas, 0, 0, canvas.width, canvas.height);
      }
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    cells += drawBubbleField(ctx, near, nearBody, st);
    cells += drawGrid(ctx, near, nearBody, nearHead, st);
    cells += drawRippleRing(ctx, near, nearBody, st);
    // The shades: a faint mirror of the rain, clipped to each lens.
    if (lenses.length && farBody) {
      for (const l of lenses) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(l.ellipse.cx, l.ellipse.cy, l.ellipse.rx, l.ellipse.ry, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.translate(l.ellipse.cx - l.ellipse.rx, l.ellipse.cy - l.ellipse.ry);
        // farBody is baked at half scale for the far buffer; on the main canvas its cells draw at 2x their CSS size.
        const k = l.grid.pitchY / (far?.pitchY ?? l.grid.pitchY);
        cells += drawGrid(ctx, l.grid, farBody, null, { ...st, alpha: 0.42, bubble: null, ripple: null }, k);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    if (debug) {
      debug.cells = cells;
      debug.streams = near.layer.streams.length + (far?.layer.streams.length ?? 0);
      debug.near = near.layer.streams.length;
      debug.mode = cheap ? "cheap" : "full";
    }
  }

  /** Keep the rain's time moving during a scroll (no drawing), at the ambient rate. */
  function lastSimOnly(now: number) {
    if (now - lastFrame < AMBIENT_MS - 2) return;
    const gap = now - lastTick;
    lastFrame = now;
    lastTick = now;
    simulate(gap > 250 ? AMBIENT_MS : gap, false);
    applyFade(window.scrollY);
  }

  function tick(now: number) {
    if (!running) return;
    raf = window.requestAnimationFrame(tick);
    const scroll = window.scrollY;
    // While the page is scrolling the canvas is left alone (it scrolls with the page
    // as it is): measured at 4x CPU, even 12 fps of rain cost the scroll frames. The
    // rain is simulated on, so it resumes at the scroll's speed-up the moment the
    // scroll pauses. 60 fps only for the ripple ring.
    if (now - scrolledAt < SCROLL_QUIET_MS) {
      lastSimOnly(now);
      return;
    }
    const lively = ripple !== null;
    const minGap = lively && quality < 2 ? FRAME_MS : AMBIENT_MS;
    if (now - lastFrame < minGap - 2) return;
    const t0 = debug ? performance.now() : 0;
    const gap = now - lastTick;
    lastFrame = now;
    lastTick = now;
    // Back from a real pause: no burst.
    const dt = gap > 250 ? AMBIENT_MS : gap;
    simulate(dt, true);
    const t1 = debug ? performance.now() : 0;
    applyFade(scroll);
    draw();
    if (debug) {
      debug.simMs += t1 - t0;
      debug.drawMs += performance.now() - t1;
    }
    if (debug) {
      debug.frames += 1;
      debug.workMs += performance.now() - t0;
    }
    if (fadeAlpha <= 0.003) stop();
  }

  function start() {
    if (running || disposed || reducedMotion || !onScreen || document.hidden || quality >= 3) return;
    if (scrollFade(window.scrollY) <= 0.003) return;
    running = true;
    lastTick = performance.now();
    raf = window.requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    window.cancelAnimationFrame(raf);
  }

  /**
   * A still, composed frame (reduced motion, or the governor's last level):
   * the rain run forward a few seconds in fixed steps, then frozen mid-fall.
   */
  function still() {
    farDrawnAt = -1e9;
    if (sim < 3000) {
      for (let i = 0; i < 100; i++) simulate(33, false);
    }
    applyFade(window.scrollY);
    draw();
  }

  function layout() {
    measure();
    sim = 0;
    nextDejaVu = 20000 + random() * 20000;
    if (reducedMotion || quality >= 3) still();
  }

  // ---- events --------------------------------------------------------------
  function inHero(x: number, y: number): boolean {
    const cx = x + window.scrollX - originX;
    const cy = y + window.scrollY - originY;
    return cx >= 0 && cx <= width && cy >= 0 && cy <= height;
  }
  function onControl(e: PointerEvent): boolean {
    return e.target instanceof Element && !!e.target.closest(CONTROLS);
  }
  function startRipple(x: number, y: number) {
    ripple = { x: x + window.scrollX - originX, y: y + window.scrollY - originY, age: 0 };
    if (debug) debug.ripples += 1;
    start();
  }
  function onPointerMove(e: PointerEvent) {
    if (e.pointerType !== "mouse") return;
    clientX = e.clientX;
    clientY = e.clientY;
    pointerOn = true;
    start();
  }
  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === "mouse") {
      if (e.button !== 0 || onControl(e) || !inHero(e.clientX, e.clientY)) return;
      startRipple(e.clientX, e.clientY);
      return;
    }
    touchOnControl = onControl(e);
    touchDownAt = performance.now();
  }
  function onPointerUp(e: PointerEvent) {
    if (e.pointerType === "mouse") return;
    const quick = performance.now() - touchDownAt < 320;
    if (!quick || touchOnControl || onControl(e) || !inHero(e.clientX, e.clientY)) return;
    // A tap: the ripple, and the streams near it stay slowed for a second.
    touchX = e.clientX;
    touchY = e.clientY;
    touchUntil = performance.now() + TAP_SLOW_MS;
    startRipple(e.clientX, e.clientY);
  }
  function onPointerOut(e: PointerEvent) {
    if (e.pointerType === "mouse" && !e.relatedTarget) pointerOn = false;
  }
  function onBlur() {
    pointerOn = false;
  }
  function onScroll() {
    scrolledAt = performance.now();
    applyFade(window.scrollY);
    start();
  }
  function onVisibility() {
    if (document.hidden) stop();
    else start();
  }

  const io = new IntersectionObserver((entries) => {
    onScreen = entries[0]?.isIntersecting ?? true;
    if (onScreen) start();
    else stop();
  });
  io.observe(layer);

  let lastSize = "";
  const ro = new ResizeObserver(() => {
    const r = layer.getBoundingClientRect();
    const size = `${Math.round(r.width)}x${Math.round(r.height)}`;
    if (size === lastSize) return;
    const first = lastSize === "";
    lastSize = size;
    if (first) return; // the initial layout() below already measured
    // Keep the running rain: only the masks and the grid size change.
    const keepSim = sim;
    measure();
    sim = keepSim;
    if (reducedMotion || quality >= 3) still();
  });
  ro.observe(layer);
  // The logo image, the badges and the backdrop stream in after the layer mounts:
  // re-measure the masks (holds, face) without restarting the rain.
  const remask = () => {
    if (disposed || !near) return;
    const keep = { near, far, lenses };
    const keepSim = sim;
    measure();
    sim = keepSim;
    // Same grid size: carry the live streams and glyphs over, take the new masks.
    for (const [a, b] of [
      [keep.near, near],
      [keep.far, far],
    ] as const) {
      if (!a || !b || a.layer.cols !== b.layer.cols || a.layer.rows !== b.layer.rows) continue;
      b.layer = a.layer;
      b.firstAt = a.firstAt;
    }
    if (reducedMotion || quality >= 3) still();
  };
  const relayouts = [900, 2600].map((ms) => window.setTimeout(remask, ms));

  const mo = new MutationObserver(() => {
    const q = readQuality();
    if (q === quality) return;
    const wasCheap = quality >= 2;
    quality = q;
    if (wasCheap !== quality >= 2) layout();
    else resizeCanvas();
    if (quality >= 3) {
      stop();
      still();
    } else {
      start();
    }
  });
  if (article) mo.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });
  quality = readQuality();

  layout();
  if (!(reducedMotion || quality >= 3)) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    document.addEventListener("pointerout", onPointerOut, { passive: true });
    window.addEventListener("blur", onBlur);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    start();
  }

  return () => {
    disposed = true;
    stop();
    releaseAtlas(nearBody);
    releaseAtlas(nearHead);
    releaseAtlas(farBody);
    io.disconnect();
    ro.disconnect();
    mo.disconnect();
    relayouts.forEach((t) => window.clearTimeout(t));
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
    document.removeEventListener("pointerout", onPointerOut);
    window.removeEventListener("blur", onBlur);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
