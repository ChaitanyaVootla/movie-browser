/**
 * Tom Riddle's diary over Chamber of Secrets' hero: the loop, the input and
 * the page's rules (pause off screen and in hidden tabs, the frame-time
 * governor, reduced motion).
 *
 * At rest nothing runs: the canvas keeps its last frame (the open book with
 * blank pages). Every 12-20 s the diary writes a line by itself; a held
 * pointer (or a finger) on the pages writes with a dip pen; a click or tap on
 * the book without dragging is a stab that wells up as a stain; scrolling
 * lifts the page corners. Each ink sinks back into the paper and is gone.
 *
 * Input never blocks the page: the layer is `pointer-events: none` and every
 * pointer/touch/scroll listener is passive on window. Only while a stroke that
 * BEGAN on the book is held, `selectstart` and `dragstart` are cancelled, so
 * writing does not select the title or drag the backdrop picture; nothing else
 * (no other selection, no scrolling) is touched.
 */

import { blotRadius, inkLook, makeCorners, makeDrips, makeStainField, paintStain, penWidth, stepCorners, dripRun } from "./ink";
import type { Drip, InkTiming, StainField } from "./ink";
import { drawFrame, INK, INK_RGB, type DrawGroup } from "./draw";
import { findLogo, loadInkTops, measureLogo, NAVBAR, PHONE_WIDTH, placeBook, rotatedHalf, type BookPlacement, type InkTops } from "./layout";
import { drawBook, onBook, pageAt, type Side } from "./paper";
import type { DiaryParams } from "./params";
import { createQuillRig } from "./quill-rig";
import { createRng, OWN_LINES, REPLY_LINES, writeScript, type Rng, type Script } from "./script";

export interface DiaryParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  canvas: HTMLCanvasElement;
  /** The quill and its shadow (moved by transform only). */
  quill: HTMLCanvasElement;
  quillShadow: HTMLCanvasElement;
  params: DiaryParams;
  reducedMotion: boolean;
  seed?: number;
}

interface Group extends DrawGroup {
  kind: "script" | "pen" | "stain";
  side: Side;
  start: number;
  gctx: CanvasRenderingContext2D;
  script?: Script;
  cursor?: number[];
  pts?: Array<{ x: number; y: number; w: number }>;
  drawn?: number;
  field?: StainField;
  drips?: Drip[];
  image?: ImageData;
}

interface DiaryDebug {
  frames: number;
  workMs: number;
  mode: string;
  groups: number;
  /** Highest page-corner lift (0..1). */
  lift: number;
  /** Book centre in client px, its angle and page size, for the shoot scripts. */
  book: () => { x: number; y: number; angle: number; pw: number; ph: number } | null;
  write: () => void;
  /** The logo ink profile the placement used. */
  ink: () => InkTops | null;
  stab: () => void;
}

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
const MAX_GROUPS = 6;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

function canvasFilters(ctx: CanvasRenderingContext2D): boolean {
  if (!("filter" in ctx)) return false;
  ctx.filter = "blur(1px)";
  const ok = ctx.filter === "blur(1px)";
  ctx.filter = "none";
  return ok;
}

export function runDiary(parts: DiaryParts): () => void {
  const { layer, section, article, canvas, params, reducedMotion } = parts;
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) return () => {};
  const ctx: CanvasRenderingContext2D = maybeCtx;
  const rng: Rng = createRng(parts.seed ?? (Math.random() * 2 ** 32) >>> 0);
  const filters = canvasFilters(ctx);
  const base = document.createElement("canvas");
  const scratch = document.createElement("canvas");
  const corners = makeCorners(rng);
  const groups: Group[] = [];
  const quill = createQuillRig(parts.quill, parts.quillShadow);

  let place: BookPlacement | null = null;
  let ink: InkTops | null = null;
  let book = new DOMMatrix();
  let dpr = 1;
  let originX = 0; // book centre in canvas CSS px
  let originY = 0;
  let pageLeft = 0; // layer's page position
  let pageTop = 0;
  let level = quality(article);
  let visible = true;
  let disposed = false;
  let frame = 0;
  let last = 0;
  let writeTimer = 0;
  let lastStab = -1e9;
  let draught = 0;
  let lastScrollY = window.scrollY;
  let lastScrollT = performance.now();
  let shown = false;
  let lineIx = Math.floor(rng() * OWN_LINES.length);
  let replyIx = Math.floor(rng() * REPLY_LINES.length);

  // The visitor's pen: pressed on the book, not yet known to be a drag or a stab.
  let press: { x: number; y: number; cx: number; cy: number; t: number; moved: number } | null = null;
  let pen: Group | null = null;
  let penLast: { x: number; y: number; t: number; w: number } | null = null;
  let dwellAt = 0;
  let replyFor: Side | null = null;

  const debug: DiaryDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "rest",
          groups: 0,
          lift: 0,
          book: () => {
            if (!place) return null;
            const r = layer.getBoundingClientRect();
            return { x: r.left + place.cx, y: r.top + place.cy, angle: place.angle, pw: place.g.pw, ph: place.g.ph };
          },
          write: () => writeLine("right", false),
          ink: () => ink,
          stab: () => place && stab(place.g.pw * 0.45, -place.g.ph * 0.05),
        }
      : null;
  if (debug) (window as unknown as { __diary?: DiaryDebug }).__diary = debug;

  const running = () => !disposed && visible && !document.hidden && level < 3 && !reducedMotion;

  // ---- layout --------------------------------------------------------------------------
  function measure(): void {
    if (disposed) return;
    const rect = layer.getBoundingClientRect();
    pageLeft = rect.left + window.scrollX;
    pageTop = rect.top + window.scrollY;
    const phone = window.innerWidth < PHONE_WIDTH;
    const logo = measureLogo(layer, section);
    const next = placeBook({
      width: Math.max(1, rect.width),
      height: Math.max(1, rect.height),
      phone,
      logo,
      ink,
      params,
    });
    const nextDpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const same =
      place &&
      Math.abs(place.cx - next.cx) < 0.5 &&
      Math.abs(place.cy - next.cy) < 0.5 &&
      Math.abs(place.g.W - next.g.W) < 0.5 &&
      nextDpr === dpr;
    quill.layout(next, logo, ink, phone ? 10 : NAVBAR - 10, rect.width, nextDpr, !!press);
    if (same) return;
    place = next;
    dpr = nextDpr;
    const { g } = next;
    const { hx, hy } = rotatedHalf(g, next.angle);
    const mx = g.W * 0.1;
    const mTop = g.W * 0.07;
    const mBottom = g.W * 0.17;
    const cw = Math.ceil(2 * hx + 2 * mx);
    const chh = Math.ceil(2 * hy + mTop + mBottom);
    originX = hx + mx;
    originY = hy + mTop;
    for (const c of [canvas, base, scratch]) {
      c.width = Math.round(cw * dpr);
      c.height = Math.round(chh * dpr);
    }
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${chh}px`;
    canvas.style.transform = `translate3d(${(next.cx - originX).toFixed(1)}px, ${(next.cy - originY).toFixed(1)}px, 0)`;
    book = new DOMMatrix().scale(dpr).translate(originX, originY).rotate((next.angle * 180) / Math.PI);
    const bctx = base.getContext("2d");
    if (bctx) {
      bctx.setTransform(book);
      drawBook(bctx, g, dpr, 7);
    }
    // The ink canvases belong to the old placement: start clean.
    groups.length = 0;
    pen = null;
    redraw(performance.now());
  }

  function show(): void {
    if (shown || disposed) return;
    shown = true;
    measure();
    canvas.dataset.ready = "";
    layer.dataset.ready = "";
  }

  // ---- groups --------------------------------------------------------------------------
  function fullCanvas(): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } | null {
    const c = document.createElement("canvas");
    c.width = canvas.width;
    c.height = canvas.height;
    const g = c.getContext("2d");
    if (!g) return null;
    g.setTransform(book);
    g.lineCap = "round";
    g.lineJoin = "round";
    g.strokeStyle = INK;
    g.fillStyle = INK;
    return { c, g };
  }

  function addGroup(grp: Group): void {
    groups.push(grp);
    while (groups.length > MAX_GROUPS) groups.shift();
  }

  function writeLine(side: Side, reply: boolean, now = performance.now()): void {
    if (!place) return;
    const { g } = place;
    const fc = fullCanvas();
    if (!fc) return;
    const text = reply ? (REPLY_LINES[replyIx++ % REPLY_LINES.length] ?? "") : (OWN_LINES[lineIx++ % OWN_LINES.length] ?? "");
    const x0 = side === "left" ? -g.pw : 0;
    const xh = Math.max(3.2, g.pw * 0.064);
    const script = writeScript(
      text,
      { left: x0 + g.pw * 0.14, top: -g.ph / 2 + g.ph * (0.08 + rng() * 0.3), width: g.pw * 0.76 },
      { xh, maxLines: 3, nib: Math.max(0.8, xh * 0.22) },
      rng
    );
    const timing: InkTiming = { writeEnd: now + script.duration * 1000, hold: 2000, soak: 1700 };
    addGroup({
      kind: "script",
      side,
      start: now,
      canvas: fc.c,
      gctx: fc.g,
      place: null,
      timing,
      writing: true,
      sheen: null,
      script,
      cursor: script.strokes.map(() => 0),
    });
    start();
  }

  function stab(x: number, y: number, now = performance.now()): void {
    if (!place || now - lastStab < 5000) return;
    lastStab = now;
    const { g } = place;
    const side: Side = x < 0 ? "left" : "right";
    // Into the page, clear of the gutter and the edges.
    const cx = side === "left" ? Math.min(-g.pw * 0.25, Math.max(-g.pw * 0.75, x)) : Math.max(g.pw * 0.25, Math.min(g.pw * 0.75, x));
    const cy = Math.min(g.ph * 0.18, Math.max(-g.ph * 0.3, y));
    const R = g.pw * 0.34;
    const q = level >= 2 ? 1 : 1.5;
    const field = makeStainField(cx, cy, R, g.ph / 2, q, rng);
    const c = document.createElement("canvas");
    c.width = field.cols;
    c.height = field.rows;
    const gctx = c.getContext("2d");
    if (!gctx) return;
    addGroup({
      kind: "stain",
      side,
      start: now,
      canvas: c,
      gctx,
      place: { x: field.x0, y: field.y0, w: field.cols / q, h: field.rows / q },
      timing: { writeEnd: now + 2300, hold: 500, soak: 1900 },
      writing: true,
      sheen: { x: cx, y: cy, r: R * 0.5, k: 1 },
      field,
      drips: makeDrips(field, g.ph / 2, rng),
      image: gctx.createImageData(field.cols, field.rows),
    });
    scheduleWrite(9000 + rng() * 6000);
    start();
  }

  function advance(now: number): void {
    for (const grp of groups) {
      if (grp.kind === "script" && grp.script && grp.cursor) {
        const el = (now - grp.start) / 1000;
        grp.script.strokes.forEach((s, si) => {
          const from = grp.cursor?.[si] ?? 0;
          let to = from;
          while (to + 1 < s.t.length && (s.t[to + 1] ?? Infinity) <= el) to++;
          if (to > from) {
            for (let i = Math.max(1, from); i <= to; i++) {
              grp.gctx.lineWidth = ((s.w[i - 1] ?? 1) + (s.w[i] ?? 1)) / 2;
              grp.gctx.beginPath();
              grp.gctx.moveTo(s.x[i - 1] ?? 0, s.y[i - 1] ?? 0);
              grp.gctx.lineTo(s.x[i] ?? 0, s.y[i] ?? 0);
              grp.gctx.stroke();
            }
            if (grp.cursor) grp.cursor[si] = to;
          }
        });
        grp.writing = now < grp.timing.writeEnd;
      } else if (grp.kind === "stain" && grp.field && grp.image && grp.drips) {
        const t = (now - grp.start) / 1000;
        if (t <= 2.4) {
          paintStain(grp.field, Math.min(t, grp.field.grow + 0.4), grp.image.data, INK_RGB);
          grp.gctx.putImageData(grp.image, 0, 0);
          const f = grp.field;
          grp.gctx.setTransform(f.q, 0, 0, f.q, -f.x0 * f.q, -f.y0 * f.q);
          grp.gctx.fillStyle = INK;
          grp.gctx.strokeStyle = INK;
          grp.gctx.lineCap = "round";
          for (const d of grp.drips) {
            const run = dripRun(d, t);
            if (run <= 0.2) continue;
            const steps = Math.max(2, Math.ceil(run / 1.5));
            for (let i = 1; i <= steps; i++) {
              const a = (run * (i - 1)) / steps;
              const b = (run * i) / steps;
              grp.gctx.lineWidth = d.width * (1 - (0.35 * i) / steps);
              grp.gctx.beginPath();
              grp.gctx.moveTo(d.x + Math.sin(a * 0.15) * d.sway, d.y0 + a);
              grp.gctx.lineTo(d.x + Math.sin(b * 0.15) * d.sway, d.y0 + b);
              grp.gctx.stroke();
            }
            grp.gctx.beginPath();
            grp.gctx.arc(d.x + Math.sin(run * 0.15) * d.sway, d.y0 + run, d.width * 0.7, 0, Math.PI * 2);
            grp.gctx.fill();
          }
          grp.gctx.setTransform(1, 0, 0, 1, 0, 0);
        }
        grp.writing = now < grp.timing.writeEnd;
        if (grp.sheen) grp.sheen.k = Math.max(0, 1 - t / 1.8);
      }
    }
    // The visitor's pen.
    if (pen?.pts && pen.drawn !== undefined) {
      const pts = pen.pts;
      for (let i = Math.max(1, pen.drawn); i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        if (!a || !b) continue;
        pen.gctx.lineWidth = (a.w + b.w) / 2;
        pen.gctx.beginPath();
        pen.gctx.moveTo(a.x, a.y);
        pen.gctx.lineTo(b.x, b.y);
        pen.gctx.stroke();
      }
      pen.drawn = Math.max(pen.drawn, pts.length);
      // Held still: ink pools into a blot.
      const tip = pts[pts.length - 1];
      const r = blotRadius(now - dwellAt, penScale());
      if (tip && r > 0) {
        pen.gctx.beginPath();
        pen.gctx.arc(tip.x, tip.y, r, 0, Math.PI * 2);
        pen.gctx.fill();
      }
    }
    for (let i = groups.length - 1; i >= 0; i--) {
      const grp = groups[i];
      if (grp && grp !== pen && !reducedMotion && inkLook(now, grp.timing, grp.writing).done) groups.splice(i, 1);
    }
  }

  const penScale = () => (place ? Math.max(0.75, Math.min(1.25, place.g.pw / 64)) : 1);

  // ---- the loop ------------------------------------------------------------------------
  function redraw(now: number): boolean {
    if (!place || !shown) return false;
    const still = reducedMotion ? { alpha: 0.72, blur: 1.1, damp: 0.1 } : undefined;
    return drawFrame({ ctx, base, scratch, book, g: place.g, groups, corners, now, filters, dpr, still });
  }

  function start(): void {
    if (frame || !running()) return;
    last = 0;
    frame = window.requestAnimationFrame(tick);
  }

  function stop(): void {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
  }

  let quillMoving = false;
  function tick(now: number): void {
    frame = 0;
    if (!running()) return;
    // The pen under the visitor's hand, a fresh stain and the draught run at 60 fps; the diary's own
    // slow hand and ink sinking in read the same at 30, for half the work.
    const brisk = quillMoving || !!pen || !!press || corners.some((c) => c.lift > 0.002) || groups.some((g) => g.kind === "stain" && now - g.start < 2400);
    const budget = level >= 2 || !brisk ? 1000 / 30 : 1000 / 60;
    if (last && now - last < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    // A press held still on a page is writing: the pen goes down and pools.
    if (press && !pen && now - press.t > 260) beginPen(now);
    draught *= Math.exp(-dt / 0.6);
    const flapping = stepCorners(corners, Math.min(1, draught), now / 1000, dt);
    advance(now);
    quillMoving = quill.step(dt, now, !!pen || !!press);
    if (replyFor && !pen && !groups.some((g) => g.kind === "pen" && !inkLook(now, g.timing, false).done && now < g.timing.writeEnd + g.timing.hold + g.timing.soak * 0.55)) {
      const side = replyFor;
      replyFor = null;
      writeLine(side, true, now);
      scheduleWrite(params.every * 1000 + 8000);
    }
    redraw(now);
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
      debug.groups = groups.length;
      debug.lift = corners.reduce((m, c) => Math.max(m, c.lift), 0);
      debug.mode = pen ? "pen" : groups.length ? "ink" : flapping ? "draught" : "rest";
    }
    if (groups.length || flapping || press || pen || replyFor || quillMoving) frame = window.requestAnimationFrame(tick);
    else redraw(now); // a clean last frame, then rest
  }

  function scheduleWrite(ms: number): void {
    window.clearTimeout(writeTimer);
    writeTimer = window.setTimeout(() => {
      writeTimer = 0;
      if (!running() || pen || press || groups.some((g) => g.kind !== "stain")) {
        scheduleWrite(3000);
        return;
      }
      writeLine("right", false);
      scheduleWrite((params.every - 4 + rng() * 8) * 1000);
    }, Math.max(200, ms));
  }

  // ---- input ---------------------------------------------------------------------------
  function toBook(clientX: number, clientY: number): { x: number; y: number } | null {
    if (!place) return null;
    const lx = clientX + window.scrollX - pageLeft - place.cx;
    const ly = clientY + window.scrollY - pageTop - place.cy;
    const c = Math.cos(-place.angle);
    const s = Math.sin(-place.angle);
    return { x: lx * c - ly * s, y: lx * s + ly * c };
  }

  const block = (e: Event) => e.preventDefault();
  function holdSelection(on: boolean): void {
    if (on) {
      document.addEventListener("selectstart", block);
      document.addEventListener("dragstart", block);
    } else {
      document.removeEventListener("selectstart", block);
      document.removeEventListener("dragstart", block);
    }
  }

  function down(clientX: number, clientY: number, target: EventTarget | null): void {
    if (!place || !running()) return;
    if (target instanceof Element && target.closest(INTERACTIVE)) return;
    const p = toBook(clientX, clientY);
    if (!p || !onBook(place.g, p.x, p.y)) return;
    press = { x: p.x, y: p.y, cx: clientX, cy: clientY, t: performance.now(), moved: 0 };
    quill.press(clientX + window.scrollX - pageLeft, clientY + window.scrollY - pageTop);
    holdSelection(true);
    start();
  }

  function beginPen(now: number): void {
    if (!press || !place || pen) return;
    if (!pageAt(place.g, press.x, press.y, 1)) return;
    const fc = fullCanvas();
    if (!fc) return;
    const w = penWidth(0, penScale());
    pen = {
      kind: "pen",
      side: press.x < 0 ? "left" : "right",
      start: now,
      canvas: fc.c,
      gctx: fc.g,
      place: null,
      timing: { writeEnd: Infinity, hold: 1000, soak: 1600 },
      writing: true,
      sheen: null,
      pts: [{ x: press.x, y: press.y, w }],
      drawn: 0,
    };
    penLast = { x: press.x, y: press.y, t: now, w };
    dwellAt = now;
    addGroup(pen);
    window.clearTimeout(writeTimer);
  }

  function move(clientX: number, clientY: number): void {
    if (!press) return;
    const now = performance.now();
    press.moved = Math.max(press.moved, Math.hypot(clientX - press.cx, clientY - press.cy));
    quill.move(clientX + window.scrollX - pageLeft, clientY + window.scrollY - pageTop, now);
    if (!pen && press.moved > 3) beginPen(now);
    if (!pen?.pts || !penLast) return;
    const p = toBook(clientX, clientY);
    if (!p) return;
    const dist = Math.hypot(p.x - penLast.x, p.y - penLast.y);
    if (dist < 0.4) return;
    const dt = Math.max(1, now - penLast.t) / 1000;
    const target = penWidth(dist / dt, penScale());
    const w = penLast.w + (target - penLast.w) * 0.35;
    pen.pts.push({ x: p.x, y: p.y, w });
    // A quick flick spatters a fleck of ink beside the line.
    if (dist / dt > 520 && rng() < 0.07) {
      const off = 2 + rng() * 3;
      const nx = -(p.y - penLast.y) / dist;
      const ny = (p.x - penLast.x) / dist;
      pen.gctx.beginPath();
      pen.gctx.arc(p.x + nx * off * (rng() < 0.5 ? -1 : 1), p.y + ny * off, 0.35 + rng() * 0.45, 0, Math.PI * 2);
      pen.gctx.fill();
    }
    penLast = { x: p.x, y: p.y, t: now, w };
    dwellAt = now;
    start();
  }

  function up(clientX: number, clientY: number): void {
    if (!press) return;
    const now = performance.now();
    holdSelection(false);
    quill.release(now);
    if (pen) {
      pen.timing.writeEnd = now;
      pen.writing = false;
      const xs = pen.pts ?? [];
      const mean = xs.reduce((s, q) => s + q.x, 0) / Math.max(1, xs.length);
      replyFor = mean < 0 ? "right" : "left";
      pen = null;
      penLast = null;
    } else if (press.moved < 5 && now - press.t < 450) {
      const p = toBook(clientX, clientY);
      if (p) stab(p.x, p.y, now);
    }
    press = null;
    start();
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    down(e.clientX, e.clientY, e.target);
  }
  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch" || !press) return;
    if ((e.buttons & 1) === 0) {
      up(e.clientX, e.clientY);
      return;
    }
    const list = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
    if (list.length > 1) list.forEach((c) => move(c.clientX, c.clientY));
    else move(e.clientX, e.clientY);
  }
  function onPointerUp(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    up(e.clientX, e.clientY);
  }
  function onTouchStart(e: TouchEvent): void {
    const t = e.touches[0];
    if (!t || e.touches.length > 1) {
      if (press) up(-1e6, -1e6);
      return;
    }
    down(t.clientX, t.clientY, e.target);
  }
  function onTouchMove(e: TouchEvent): void {
    const t = e.touches[0];
    if (t) move(t.clientX, t.clientY);
  }
  function onTouchEnd(e: TouchEvent): void {
    const t = e.changedTouches[0];
    if (t) up(t.clientX, t.clientY);
  }

  function onScroll(): void {
    const now = performance.now();
    const y = window.scrollY;
    // px per ms; the first event of a gesture (after a quiet spell) counts as one frame's worth.
    const gap = now - lastScrollT;
    const v = Math.abs(y - lastScrollY) / (gap > 120 ? 16 : Math.max(8, gap));
    lastScrollY = y;
    lastScrollT = now;
    draught = Math.min(1.2, Math.max(draught, v / 0.35));
    if (running() && v > 0.05) start();
  }

  // ---- lifecycle -----------------------------------------------------------------------
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) start();
    else stop();
  });
  io.observe(section);
  const ro = new ResizeObserver(() => {
    if (shown) measure();
  });
  ro.observe(section);
  const governor = new MutationObserver(() => {
    const next = quality(article);
    if (next === level) return;
    const was = level;
    level = next;
    if (level >= 3) {
      stop();
      groups.length = 0;
      pen = null;
      press = null;
      holdSelection(false);
      quill.rest();
      redraw(performance.now()); // the still: the book, pages blank, the quill lying on it
      return;
    }
    if ((was >= 2) !== (level >= 2)) {
      place = null; // re-render at the new resolution
      measure();
    }
    start();
  });
  if (article) governor.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  governor.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });
  function onVisibility(): void {
    if (document.hidden) stop();
    else start();
  }

  // Place over the letters' real tops once the logo's alpha is read; show then (or after 1.5 s anyway).
  const fallback = window.setTimeout(show, 1500);
  const remeasure = [2500, 5000].map((ms) => window.setTimeout(() => shown && measure(), ms));
  const logoImg = findLogo(section);
  const logoRect = measureLogo(layer, section);
  if (logoImg && logoRect) {
    const read = () =>
      loadInkTops(logoImg, measureLogo(layer, section) ?? logoRect).then((tops) => {
        if (disposed) return;
        ink = tops;
        if (shown) measure();
        else show();
      });
    if (logoImg.complete && logoImg.naturalWidth > 0) void read();
    else logoImg.addEventListener("load", () => void read(), { once: true });
  }

  if (reducedMotion) {
    // One composed still: blank aged pages with a line of ink half sunk into the right-hand page.
    const once = window.setTimeout(() => {
      show();
      writeLine("right", false, -1e7);
      stop();
      advance(1e7);
      quill.rest();
      redraw(performance.now());
    }, 1600);
    return () => {
      disposed = true;
      window.clearTimeout(once);
      window.clearTimeout(fallback);
      remeasure.forEach((t) => window.clearTimeout(t));
      io.disconnect();
      ro.disconnect();
      governor.disconnect();
    };
  }

  window.addEventListener("pointerdown", onPointerDown, { passive: true });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerup", onPointerUp, { passive: true });
  window.addEventListener("pointercancel", onPointerUp, { passive: true });
  window.addEventListener("touchstart", onTouchStart, { passive: true });
  window.addEventListener("touchmove", onTouchMove, { passive: true });
  window.addEventListener("touchend", onTouchEnd, { passive: true });
  window.addEventListener("touchcancel", onTouchEnd, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  scheduleWrite(params.first * 1000);

  return () => {
    disposed = true;
    stop();
    holdSelection(false);
    window.clearTimeout(writeTimer);
    window.clearTimeout(fallback);
    remeasure.forEach((t) => window.clearTimeout(t));
    io.disconnect();
    ro.disconnect();
    governor.disconnect();
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerUp);
    window.removeEventListener("touchstart", onTouchStart);
    window.removeEventListener("touchmove", onTouchMove);
    window.removeEventListener("touchend", onTouchEnd);
    window.removeEventListener("touchcancel", onTouchEnd);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    if (debug) delete (window as unknown as { __diary?: DiaryDebug }).__diary;
  };
}
