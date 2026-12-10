/**
 * The snap, on the page: finds the hero's logo, takes it over, runs the frame
 * loop and the timers, and listens to the visitor.
 *
 * Progressive enhancement over the real logo `<img>`: it stays on screen while
 * every letter is whole and nothing moves (the loop is stopped then, and the
 * canvas is empty). The moment a letter is touched the canvas draws the logo
 * from its letter bitmaps, pixel for pixel the same image, and the `<img>` is
 * hidden in the same frame; when all is whole again it comes back.
 *
 * Cost model:
 * - at rest nothing runs; timers wake the next snap (Infinity War) or the next
 *   small sign of life (Endgame);
 * - one canvas, only around the logo and the air up and to its right, at most
 *   60 frames a second (30 at governor level 2, with half the flakes);
 * - nothing in the frame loop or the input handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners
 * are passive, a click on a control stays the control's.
 */

import { loadReadableLogo } from "../dune/logo-sand";
import { PHONE_WIDTH, canvasRegion, containedBox, type Rect } from "./layout";
import { buildLogoModel, type LogoModel } from "./logo-model";
import { createRng } from "./order";
import type { SnapVariant } from "./params";
import { createScene, type Scene, type SceneOptions } from "./scene";

export interface SnapDustParts {
  layer: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** The hero's content column (the layer's parent). */
  container: HTMLElement;
  hero: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  /** Endgame: the element whose presence keeps the logo hidden until we take over. */
  hold: HTMLElement | null;
  variant: SnapVariant;
  /** Multiplies the flake count (authored). */
  flakes: number;
}

/** Development counters for the perf and render checks (`window.__snapDust`). */
interface SnapDebug {
  frames: number;
  workMs: number;
  flakes: number;
  letters: number;
  cells: number;
  cell: number;
  method: string;
  canvas: boolean;
  snap: () => boolean;
  ring: () => boolean;
  lift: () => void;
}

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, video, iframe, [role='button'], [role='link'], [role='tab'], [role='dialog'], [contenteditable='true']";
/** Text the visitor may be reading or selecting: not "empty hero space". */
const TEXT = "p, h1, h2, h3, h4, h5, li, dd, dt, time, blockquote";
const FRAME_MS = 1000 / 60;
const CHEAP_FRAME_MS = 1000 / 30;
/** Desktop cell cap (phones get half): cells about 3 CSS px, a fine ragged front. */
const CELL_CAP = 9000;
/** Desktop flakes per snap (phones get half). */
const FLAKE_BUDGET = 1150;
const FIRST_SNAP_MS = 4000;
const SNAP_EVERY_MS: readonly [number, number] = [30000, 45000];
const CLICK_SNAP_MS = 6000;
const RING_EVERY_MS = 1700;
const SIGN_OF_LIFE_MS: readonly [number, number] = [40000, 60000];
/** A phone: a beat (the ring, or lifted flakes) every 4-6 s, the first soon after the intro. */
const PHONE_LIFE_MS: readonly [number, number] = [4000, 6000];
const PHONE_FIRST_LIFE_MS = 4200;
const LOGO_WAIT_MS = 20000;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

function relative(rect: DOMRect, origin: DOMRect): Rect {
  return { left: rect.left - origin.left, top: rect.top - origin.top, width: rect.width, height: rect.height };
}

export function runSnapDust(parts: SnapDustParts): () => void {
  const { layer, canvas, ctx, container, hero, article, hold, variant } = parts;
  const rng = createRng((Math.random() * 2 ** 32) >>> 0);
  const between = ([a, b]: readonly [number, number]) => a + rng() * (b - a);
  let disposed = false;
  let level = quality(article);

  let logoImg: HTMLImageElement | null = null;
  let copy: HTMLImageElement | null = null;
  let copyKey = "";
  let modelKey = "";
  let model: LogoModel | null = null;
  let scene: Scene | null = null;
  const sceneOptions: SceneOptions = {
    variant,
    dpr: 1,
    fadeX0: 0,
    fadeX1: 1,
    rng,
    cheap: () => level >= 2,
    flakeBudget: FLAKE_BUDGET,
  };

  let dpr = 1;
  let ox = 0;
  let oy = 0;
  let canvasPageX = 0;
  let canvasPageY = 0;
  let scrollRange = 300;
  let restoreOpacity = "";
  let restoreTransition = "";
  let handedOff = false;
  let imageShown = true;
  let onScreen = true;
  let frame = 0;
  let last = 0;
  let lastScroll = window.scrollY;
  let lastClickSnap = -Infinity;
  let lastRing = -Infinity;
  let snapTimer = 0;
  let wakeTimer = 0;
  let lifeTimer = 0;
  const started = performance.now();

  const debug: SnapDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          flakes: 0,
          letters: 0,
          cells: 0,
          cell: 0,
          method: "",
          canvas: false,
          snap: () => trySnap(true),
          ring: () => tryRing(true),
          lift: () => {
            scene?.liftSomewhere(performance.now());
            start();
          },
        }
      : null;
  if (debug) (window as unknown as { __snapDust?: SnapDebug }).__snapDust = debug;

  function phone(): boolean {
    return window.innerWidth < PHONE_WIDTH;
  }

  function showImage(show: boolean) {
    if (!logoImg || show === imageShown) return;
    imageShown = show;
    logoImg.style.opacity = show ? restoreOpacity : "0";
  }

  function markReady() {
    if (hold && !hold.hasAttribute("data-snap-ready")) hold.setAttribute("data-snap-ready", "");
  }

  function currentLogo(): HTMLImageElement | null {
    const img = hero.querySelector<HTMLImageElement>('[data-testid="hero-logo"] img');
    return img && img.complete && img.naturalWidth > 0 && img.currentSrc ? img : null;
  }

  /** Measure (the only place that reads layout) and build what changed. */
  function layout(): boolean {
    if (!logoImg || !copy) return false;
    const layerRect = layer.getBoundingClientRect();
    const imgRect = logoImg.getBoundingClientRect();
    if (imgRect.width < 4 || imgRect.height < 4 || layerRect.width < 4) return false;
    const painted = containedBox(relative(imgRect, layerRect), logoImg.naturalWidth, logoImg.naturalHeight);
    const region = canvasRegion(
      { width: layerRect.width, height: layerRect.height },
      painted,
      relative(hero.getBoundingClientRect(), layerRect),
      phone()
    );
    canvas.style.left = `${region.left}px`;
    canvas.style.top = `${region.top}px`;
    canvas.style.width = `${region.width}px`;
    canvas.style.height = `${region.height}px`;
    dpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(1, Math.round(region.width * dpr));
    const ch = Math.max(1, Math.round(region.height * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const canvasRect = canvas.getBoundingClientRect();
    canvasPageX = canvasRect.left + window.scrollX;
    canvasPageY = canvasRect.top + window.scrollY;
    const paintedTop = imgRect.top + (imgRect.height - painted.height) / 2;
    ox = Math.round((imgRect.left - canvasRect.left) * dpr);
    oy = Math.round((paintedTop - canvasRect.top) * dpr);
    scrollRange = Math.min(420, Math.max(180, (imgRect.bottom + window.scrollY) * 0.8));
    sceneOptions.dpr = dpr;
    sceneOptions.fadeX0 = (region.fadeX0 - painted.left) * dpr;
    sceneOptions.fadeX1 = (region.fadeX1 - painted.left) * dpr;

    const devW = Math.round(painted.width * dpr);
    const devH = Math.round(painted.height * dpr);
    const cap = Math.round(CELL_CAP * parts.flakes * (phone() ? 0.5 : 1));
    const key = `${devW}x${devH}@${dpr}|${copyKey}|${cap}`;
    if (key !== modelKey || !model || !scene) {
      const minCell = Math.max(2, Math.round(3 * dpr));
      sceneOptions.flakeBudget = Math.round(FLAKE_BUDGET * parts.flakes * (phone() ? 0.5 : 1));
      model = buildLogoModel(copy, devW, devH, cap, minCell);
      if (!model) return false;
      modelKey = key;
      scene = createScene(model, sceneOptions);
      scene.onCycleEnd = scheduleSnap;
      if (debug) {
        debug.letters = model.letters.length;
        debug.cells = model.cells.count;
        debug.cell = model.cells.size;
        debug.method = model.method;
      }
    }
    return true;
  }

  function running(): boolean {
    return !disposed && onScreen && !document.hidden && level < 3 && !!scene;
  }

  function start() {
    if (frame || !running()) return;
    last = 0;
    frame = window.requestAnimationFrame(tick);
  }

  function stop() {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
  }

  function tick(now: number) {
    frame = 0;
    if (!running() || !scene) return;
    const budget = level >= 2 ? CHEAP_FRAME_MS : FRAME_MS;
    if (last && now - last < budget - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;

    const scroll = window.scrollY;
    const delta = scroll - lastScroll;
    lastScroll = scroll;
    if (variant === "snap") scene.scrollTo(Math.min(1, Math.max(0, (scroll - 2) / scrollRange)), now);
    else scene.trail(delta, dt);
    scene.step(now, dt, scroll < 4);

    const need = scene.needsCanvas();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (need) scene.draw(ctx, ox, oy, now);
    showImage(!need);

    if (debug) {
      debug.frames += 1;
      debug.workMs += performance.now() - t0;
      debug.flakes = scene.flakeCount();
      debug.canvas = need;
    }
    if (scene.busy()) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    // At rest. A snap waiting to come back wakes the loop on a timer.
    const wake = scene.wakeAt();
    if (wake > 0) {
      window.clearTimeout(wakeTimer);
      wakeTimer = window.setTimeout(start, Math.max(30, wake - performance.now()));
    }
  }

  // ---- the film's beats ----------------------------------------------------------------

  function trySnap(force = false): boolean {
    if (!scene || !running() || variant !== "snap") return false;
    if (!force && window.scrollY > 4) return false;
    const ok = scene.snap(performance.now());
    if (ok) {
      window.clearTimeout(snapTimer);
      start();
    }
    return ok;
  }

  function tryRing(force = false): boolean {
    if (!scene || !running() || variant !== "return") return false;
    const now = performance.now();
    if (!force && now - lastRing < RING_EVERY_MS) return false;
    lastRing = now;
    const ok = scene.ring(now);
    if (ok) start();
    return ok;
  }

  /** Infinity War: the next snap by itself. Retries a little later when it cannot happen now. */
  function scheduleSnap(delay = between(SNAP_EVERY_MS)) {
    if (variant !== "snap" || disposed) return;
    window.clearTimeout(snapTimer);
    snapTimer = window.setTimeout(() => {
      if (disposed) return;
      if (scene?.cycling()) return; // the cycle's end schedules the next one
      if (!trySnap()) scheduleSnap(2500);
    }, delay);
  }

  /**
   * Endgame: every 40 to 60 s, three or four flakes off one letter. A phone has
   * no hover to bring the snap out (owner, Dec 10 2026: "not visible on phone at
   * rest"), so there the logo keeps living by itself: Tony's snap (the ring)
   * every 8-12 s, a few flakes lifting off a letter in between.
   */
  let lifeBeat = 0;
  function scheduleSignOfLife(delay?: number) {
    if (variant !== "return" || disposed) return;
    window.clearTimeout(lifeTimer);
    const onPhone = phone();
    lifeTimer = window.setTimeout(() => {
      if (disposed) return;
      if (scene && running() && window.scrollY < 200 && level < 2) {
        const now = performance.now();
        if (onPhone && lifeBeat++ % 2 === 0) tryRing(true);
        else {
          scene.liftSomewhere(now);
          if (onPhone) scene.liftSomewhere(now);
          start();
        }
      }
      scheduleSignOfLife();
    }, delay ?? (onPhone ? between(PHONE_LIFE_MS) : between(SIGN_OF_LIFE_MS)));
  }

  // ---- taking over the logo ------------------------------------------------------------

  function handOff() {
    if (handedOff || !logoImg || !scene) return;
    handedOff = true;
    imageShown = true;
    restoreOpacity = logoImg.style.opacity;
    restoreTransition = logoImg.style.transition;
    // The image and the canvas swap within one frame: no fade.
    logoImg.style.transition = "none";
    layer.dataset.ready = "true";
    if (variant === "return") {
      // Endgame loads half there: only when the logo is still held back (not
      // already shown whole, which would read as Infinity War's snap).
      const heldBack = !!hold && !hold.hasAttribute("data-snap-ready") && Number(getComputedStyle(logoImg).opacity) < 0.5;
      if (heldBack && window.scrollY < 40 && level < 3) {
        showImage(false);
        scene.intro(performance.now());
      }
      markReady();
      scheduleSignOfLife(phone() ? PHONE_FIRST_LIFE_MS : undefined);
      start();
      return;
    }
    markReady();
    scheduleSnap(Math.max(600, FIRST_SNAP_MS - (performance.now() - started)));
  }

  function giveBack() {
    if (!handedOff || !logoImg) return;
    logoImg.style.opacity = restoreOpacity;
    logoImg.style.transition = restoreTransition;
    handedOff = false;
    imageShown = true;
    delete layer.dataset.ready;
  }

  /** Show the page as it is: the image back, the canvas empty. */
  function standDown() {
    giveBack();
    markReady();
    stop();
    scene?.reset();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  async function refresh() {
    if (disposed) return;
    const img = currentLogo();
    if (!img) {
      standDown();
      return;
    }
    if (img !== logoImg) {
      giveBack();
      logoImg = img;
    }
    const key = `${img.currentSrc}|${img.naturalWidth}x${img.naturalHeight}`;
    if (key !== copyKey) {
      copyKey = key;
      copy = await loadReadableLogo(img);
      if (disposed) return;
    }
    if (!copy || !layout()) {
      standDown();
      return;
    }
    handOff();
    // One frame for the new layout.
    stop();
    start();
  }

  let refreshTimer = 0;
  let refreshing = false;
  let refreshAgain = false;
  function scheduleRefresh(delay = 160) {
    window.clearTimeout(refreshTimer);
    refreshTimer = window.setTimeout(() => {
      if (refreshing) {
        refreshAgain = true;
        return;
      }
      refreshing = true;
      void refresh().finally(() => {
        refreshing = false;
        if (refreshAgain && !disposed) {
          refreshAgain = false;
          scheduleRefresh(0);
        }
      });
    }, delay);
  }

  let waitTimer = 0;
  function waitForLogo() {
    if (disposed) return;
    if (currentLogo()) {
      // Endgame is holding its logo back: take over at once.
      scheduleRefresh(variant === "return" ? 0 : 500);
      return;
    }
    if (performance.now() - started < LOGO_WAIT_MS) waitTimer = window.setTimeout(waitForLogo, 150);
    else markReady();
  }
  waitForLogo();

  // ---- input -----------------------------------------------------------------------------

  function local(e: PointerEvent): [number, number] {
    return [
      (e.clientX + window.scrollX - canvasPageX) * dpr - ox,
      (e.clientY + window.scrollY - canvasPageY) * dpr - oy,
    ];
  }

  function onPointerMove(e: PointerEvent) {
    // Fingers scroll; only a mouse or a pen brushes the letters.
    if (e.pointerType === "touch" || !scene || !running()) return;
    const [x, y] = local(e);
    if (scene.liftAt(x, y, performance.now())) start();
  }

  function onPointerDown(e: PointerEvent) {
    if (e.pointerType !== "touch" || !scene || !running()) return;
    const [x, y] = local(e);
    if (scene.liftAt(x, y, performance.now())) start();
  }

  function onClick(e: MouseEvent) {
    if (!scene || !running() || e.button !== 0) return;
    const target = e.target instanceof Element ? e.target : null;
    if (!target || !hero.contains(target)) return;
    // A click meant for a control, or on text being read, stays the page's.
    if (target.closest(INTERACTIVE) || target.closest(TEXT)) return;
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) return;
    if (variant === "snap") {
      const now = performance.now();
      if (now - lastClickSnap < CLICK_SNAP_MS) return;
      if (trySnap()) lastClickSnap = now;
    } else {
      tryRing();
    }
  }

  function onScroll() {
    start();
  }

  function onVisibility() {
    if (document.hidden) stop();
    else start();
  }

  const io = new IntersectionObserver((entries) => {
    onScreen = entries.some((entry) => entry.isIntersecting);
    if (onScreen) start();
    else stop();
  });
  io.observe(hero);

  let columnSize = "";
  const ro = new ResizeObserver((entries) => {
    const rect = entries[0]?.contentRect;
    const size = rect ? `${Math.round(rect.width)}x${Math.round(rect.height)}` : "";
    if (size === columnSize) return;
    columnSize = size;
    if (handedOff) scheduleRefresh();
  });
  ro.observe(container);

  const mo = new MutationObserver(() => {
    if (!handedOff) return;
    const img = currentLogo();
    if (img !== logoImg || (img && `${img.currentSrc}|${img.naturalWidth}x${img.naturalHeight}` !== copyKey))
      scheduleRefresh();
  });
  mo.observe(container, { subtree: true, childList: true, attributes: true, attributeFilter: ["src"] });

  const governor = new MutationObserver(() => {
    const next = quality(article);
    if (next === level) return;
    const dprChanged = next >= 2 !== level >= 2;
    level = next;
    if (level >= 3) {
      stop();
      scene?.reset();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      showImage(true);
      return;
    }
    if (dprChanged && handedOff) scheduleRefresh(0);
    start();
  });
  if (article) governor.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  governor.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });

  let lastViewport = window.innerWidth;
  function onResize() {
    // Phone toolbars change the height as they slide; only a width change moves the hero.
    if (window.innerWidth === lastViewport) return;
    lastViewport = window.innerWidth;
    scheduleRefresh(220);
  }

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onPointerDown, { passive: true });
  window.addEventListener("click", onClick, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);

  return () => {
    disposed = true;
    stop();
    for (const t of [refreshTimer, waitTimer, snapTimer, wakeTimer, lifeTimer]) window.clearTimeout(t);
    io.disconnect();
    ro.disconnect();
    mo.disconnect();
    governor.disconnect();
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("click", onClick);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    giveBack();
    // Not markReady(): React's development double mount disposes the first run
    // before it took over, and the hold must still be there for the second. The
    // hold lets go by itself (CSS) if nothing takes over.
    if (debug) delete (window as unknown as { __snapDust?: SnapDebug }).__snapDust;
  };
}
