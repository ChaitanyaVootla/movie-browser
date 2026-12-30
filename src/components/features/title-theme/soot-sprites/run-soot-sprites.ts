/**
 * Spirited Away: the boiler room's soot sprites living on the title. The
 * logo's top line is their ledge (`ledge.ts`), their minds are in `crowd.ts`,
 * their drawing in `art.ts`. This file measures the hero, reads the logo,
 * runs the loop and turns the visitor into events:
 *
 * - pointer close: the near ones freeze, eyes wide, scuttle to a letter and
 *   sink behind it, peeking over its top; they come back when it goes. The rest
 *   watch it.
 * - click or tap on empty hero space: star candy is thrown from there onto the
 *   title and they all swarm (at most once every 4 s).
 * - scroll: they look up, then duck behind the letters; back at the top they
 *   come out. The layer fades with the hero (CSS scroll timeline).
 * - phone: a resting finger is the pointer, a tap throws candy; scrolling is
 *   never blocked (every listener is passive, the layer catches nothing).
 *
 * Cost model: one 2D canvas at most 1.5x device pixels, everything baked; a
 * frame is a few blits and some small arcs. About 60 fps (30 at the frame
 * governor's level 2, with no soot puffs and the canvas at 1x); level 3 and
 * reduced motion are one composed still. Stops off screen, in a hidden tab and
 * once scrolled away. No layout reads in the loop or in the handlers.
 */

import { bakeArt, promoteArt, drawCandies, drawLooseCoal, drawPuffs, drawShadows, drawCrowd, spriteBox, type Art } from "./art";
import { calm, composeStill, makeCrowd, makeWorld, rng, stepWorld, throwCandy, tireOne, type World } from "./crowd";
import { buildLedge, flatLedge, type Ledge } from "./ledge";
import { containLeft, loadReadableLogo, logoMask, logoPixels, type Rect } from "./logo";
import { crowdFor, type SootParams } from "./params";

const PHONE_WIDTH = 768;
const FRAME_MS = 14;
const CHEAP_MS = 1000 / 30;
const CANDY_EVERY_MS = 4000;
const TAP_MS = 260;
const CONTROLS = "a, button, input, select, textarea, label, [role=button], [role=link], [role=dialog]";

export interface SootParts {
  layer: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  params: SootParams;
  reducedMotion: boolean;
  /** Development: throw candy at this point (share of the hero) once it is ready. */
  candyAt?: { x: number; y: number } | null;
}

interface SootDebug {
  frames: number;
  workMs: number;
  stepMs: number;
  mode: string;
  sprites: number;
  ready: boolean;
  logo: string;
  candy: (x: number, y: number) => void;
  tire: () => boolean;
  state?: () => { x: number; mode: string; sink: number; load: string; moving: boolean }[];
  ledge?: () => { segments: { from: number; to: number }[]; spots: { x: number; cover: number }[]; origin: Rect; size: number } | null;
}

export function runSootSprites({ layer, canvas, ctx, params, reducedMotion, candyAt }: SootParts): () => void {
  let disposed = false;
  const hero = layer.closest("section") ?? layer.parentElement ?? layer;
  const article = layer.closest<HTMLElement>("[data-title-theme]");
  const debug: SootDebug | null =
    process.env.NODE_ENV !== "production"
      ? { frames: 0, workMs: 0, stepMs: 0, mode: "", sprites: 0, ready: false, logo: "", candy: () => undefined, tire: () => false }
      : null;
  if (debug) (window as Window & { __soot?: SootDebug }).__soot = debug;

  let width = 0;
  let height = 0;
  let originX = 0;
  let originY = 0;
  let dpr = 1;
  let quality = 0;
  /** The logo's drawn rectangle in the layer (the ledge's frame). */
  let draw: Rect | null = null;
  let size = 30;
  let phone = false;
  let world: World | null = null;
  let art: Art | null = null;
  let mask: HTMLCanvasElement | null = null;
  let logoImage: HTMLImageElement | null = null;
  let logoLoad: Promise<HTMLImageElement | null> | null = null;
  let layoutKey = "";

  let clientX = 0;
  let clientY = 0;
  let pointerOn = false;
  let touchHeld = false;
  let touchDownAt = 0;
  let touchOnControl = false;
  let holdTimer = 0;
  let lastCandy = -Infinity;
  let lastScrollAt = -Infinity;
  // Page scroll, kept from scroll events (never read in the frame loop: a read there can force layout).
  let scrollX = window.scrollX;
  let scrollY = window.scrollY;

  let running = false;
  let raf = 0;
  let lastFrame = 0;
  let onScreen = true;

  function readQuality(): number {
    const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) ? n : 0;
  }

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, quality >= 2 ? 1 : 1.5);
    const w = Math.max(1, Math.round(width * dpr));
    const h = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function measure(): { box: Rect; img: HTMLImageElement | null } | null {
    const rect = layer.getBoundingClientRect();
    width = Math.round(rect.width);
    height = Math.round(rect.height);
    scrollX = window.scrollX;
    scrollY = window.scrollY;
    originX = rect.left + scrollX;
    originY = rect.top + scrollY;
    const logoEl = hero.querySelector('[data-testid="hero-logo"]');
    const img = logoEl?.querySelector("img") ?? null;
    const el = img && img.getBoundingClientRect().width > 0 ? img : logoEl;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return null;
    return { box: { left: r.left - rect.left, top: r.top - rect.top, width: r.width, height: r.height }, img: img && img.complete && img.naturalWidth > 0 ? img : null };
  }

  function bodySize(): number {
    return Math.max(20, Math.min(38, height * 0.06)) * params.size;
  }

  function buildWorld(ledge: Ledge) {
    const crowd = crowdFor(params, phone);
    const random = rng(params.seed * 7 + (phone ? 3 : 0));
    const sprites = makeCrowd(ledge, crowd.count, crowd.carriers, size, random);
    world = makeWorld(ledge, sprites, random);
    world.shyR = size * (phone ? 3.4 : 4.3) * params.shy;
    world.cheap = quality >= 2;
    if (reducedMotion || quality >= 3) composeStill(world);
    if (debug) {
      debug.sprites = sprites.length;
      debug.ready = true;
      debug.state = () =>
        (world?.sprites ?? []).map((s) => ({ x: Math.round(s.x), mode: s.mode, sink: Math.round(s.sink), load: s.load ?? "", moving: !!s.gait }));
      debug.ledge = () =>
        world && draw ? { segments: world.ledge.segments, spots: world.ledge.hideSpots.map((p) => ({ x: p.x, cover: Math.round(p.cover * 100) / 100 })), origin: draw, size } : null;
    }
  }

  async function layout() {
    const m = measure();
    resizeCanvas();
    if (!m) return;
    phone = width < PHONE_WIDTH;
    size = bodySize();
    if (m.img && !logoLoad) logoLoad = loadReadableLogo(m.img);
    if (logoLoad) {
      logoImage = await logoLoad;
      if (disposed) return;
      if (debug) debug.logo = logoImage ? "readable" : "unreadable";
    }
    const img = m.img;
    const rect = img && logoImage ? containLeft(logoImage.naturalWidth, logoImage.naturalHeight, m.box) : m.box;
    const key = `${Math.round(rect.width)}x${Math.round(rect.height)}:${phone ? "p" : "d"}:${quality >= 2 ? 1 : 0}:${logoImage ? "l" : "f"}`;
    draw = rect;
    if (key === layoutKey && world) {
      if (reducedMotion || quality >= 3) still();
      return;
    }
    layoutKey = key;
    let ledge: Ledge | null = null;
    mask = null;
    if (logoImage) {
      const px = logoPixels(logoImage, rect.width, rect.height);
      if (px) ledge = buildLedge(px.data, px.width, px.height, size);
      if (ledge) mask = logoMask(logoImage, rect.width, rect.height, dpr);
    }
    if (!ledge) ledge = flatLedge(rect.width, rect.height, size);
    if (!ledge) {
      world = null;
      return;
    }
    // Baked at the biggest body in the crowd.
    if (!art || Math.abs(art.size - size * 1.12) > 0.5 || art.scale !== dpr) {
      art = bakeArt(size * 1.12, dpr);
      if (art) promoteArt(art);
    }
    buildWorld(ledge);
    if (reducedMotion || quality >= 3) still();
    else start();
    if (candyAt && world && draw) {
      const at = candyAt;
      candyAt = null;
      window.setTimeout(() => {
        if (world && draw) throwCandy(world, at.x * width - draw.left, at.y * height - draw.top);
        start();
      }, 1500);
    }
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!world || !art || !draw) return;
    const w = world;
    const a = art;
    const t = w.t;
    ctx.setTransform(dpr, 0, 0, dpr, draw.left * dpr, draw.top * dpr);
    // Behind the letters first: the sprites sinking out of sight, then cut where a letter stands.
    const behind = w.sprites.filter((s) => s.sink > 0.5);
    if (behind.length) {
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      drawCrowd(ctx, w, a, behind, t);
      for (const s of behind) {
        const b = spriteBox(w, s);
        x0 = Math.min(x0, b.x);
        y0 = Math.min(y0, b.y);
        x1 = Math.max(x1, b.x + b.w);
        y1 = Math.max(y1, b.y + b.h);
      }
      const cx0 = Math.max(0, Math.floor(x0));
      const cy0 = Math.max(0, Math.floor(y0));
      const cx1 = Math.min(draw.width, Math.ceil(x1));
      const cy1 = Math.min(draw.height, Math.ceil(y1));
      if (cx1 > cx0 && cy1 > cy0) {
        ctx.globalCompositeOperation = "destination-out";
        if (mask) {
          const k = mask.width / draw.width;
          ctx.drawImage(mask, cx0 * k, cy0 * k, (cx1 - cx0) * k, (cy1 - cy0) * k, cx0, cy0, cx1 - cx0, cy1 - cy0);
        } else {
          ctx.fillStyle = "#000";
          ctx.fillRect(cx0, cy0, cx1 - cx0, cy1 - cy0);
        }
        ctx.globalCompositeOperation = "source-over";
      }
    }
    drawShadows(ctx, w, a);
    drawLooseCoal(ctx, w, a, w.coals);
    drawCandies(
      ctx,
      w,
      a,
      w.candies.filter((c) => c.landed)
    );
    drawCrowd(
      ctx,
      w,
      a,
      w.sprites.filter((s) => s.sink <= 0.5),
      t
    );
    if (!w.cheap) drawPuffs(ctx, w.puffs);
    drawCandies(
      ctx,
      w,
      a,
      w.candies.filter((c) => !c.landed)
    );
  }

  function toLedge(x: number, y: number): { x: number; y: number } | null {
    if (!draw) return null;
    return { x: x + scrollX - originX - draw.left, y: y + scrollY - originY - draw.top };
  }

  function insideHero(x: number, y: number): boolean {
    const px = x + scrollX - originX;
    const py = y + scrollY - originY;
    return px >= 0 && px <= width && py >= 0 && py <= height;
  }

  function tick(now: number) {
    if (!running) return;
    raf = window.requestAnimationFrame(tick);
    // About 60 fps while anything moves; 30 when they only breathe and blink (and at governor level 2).
    const slow = quality >= 2 || (world !== null && calm(world) && !pointerOn && !touchHeld);
    if (now - lastFrame < (slow ? CHEAP_MS : FRAME_MS) - 2) return;
    const gap = now - lastFrame;
    lastFrame = now;
    const dt = gap > 250 ? 1 / 60 : Math.min(0.05, gap / 1000);
    const t0 = debug ? performance.now() : 0;
    if (world) {
      const scroll = scrollY;
      world.scrollHide = scroll > 70;
      world.scrollLook = scroll > 4 && now - lastScrollAt < 300;
      if (pointerOn || touchHeld) {
        const p = toLedge(clientX, clientY);
        world.threat = p && insideHero(clientX, clientY) ? p : null;
      } else world.threat = null;
      world.cheap = quality >= 2;
      stepWorld(world, dt);
    }
    if (debug) debug.stepMs += performance.now() - t0;
    render();
    if (debug) {
      debug.frames += 1;
      debug.workMs += performance.now() - t0;
      debug.mode = quality >= 2 ? "cheap" : "full";
    }
    // Scrolled well past the hero: nothing to see.
    if (scrollY > height + 200) stop();
  }

  function start() {
    if (running || disposed || reducedMotion || !onScreen || document.hidden || quality >= 3 || !world) return;
    running = true;
    lastFrame = performance.now() - 16;
    raf = window.requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    window.cancelAnimationFrame(raf);
  }

  function still() {
    if (world) composeStill(world);
    render();
  }

  function candy(x: number, y: number) {
    const now = performance.now();
    if (!world || now - lastCandy < CANDY_EVERY_MS) return;
    const p = toLedge(x, y);
    if (!p) return;
    lastCandy = now;
    throwCandy(world, p.x, p.y);
    start();
  }
  if (debug) {
    debug.candy = (x, y) => candy(x, y);
    debug.tire = () => (world ? tireOne(world) : false);
  }

  // ---- events --------------------------------------------------------------
  function onControl(target: EventTarget | null): boolean {
    return target instanceof Element && !!target.closest(CONTROLS);
  }
  function onPointerMove(e: PointerEvent) {
    if (e.pointerType !== "mouse") {
      if (touchHeld) {
        clientX = e.clientX;
        clientY = e.clientY;
      }
      return;
    }
    clientX = e.clientX;
    clientY = e.clientY;
    pointerOn = insideHero(e.clientX, e.clientY);
    if (pointerOn) start();
  }
  function onClick(e: MouseEvent) {
    if (e instanceof PointerEvent && e.pointerType !== "" && e.pointerType !== "mouse") return;
    if (onControl(e.target) || !insideHero(e.clientX, e.clientY)) return;
    candy(e.clientX, e.clientY);
  }
  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === "mouse") return;
    touchOnControl = onControl(e.target);
    if (touchOnControl) return;
    touchDownAt = performance.now();
    clientX = e.clientX;
    clientY = e.clientY;
    window.clearTimeout(holdTimer);
    holdTimer = window.setTimeout(() => {
      touchHeld = true;
      start();
    }, TAP_MS);
  }
  function onPointerUp(e: PointerEvent) {
    if (e.pointerType === "mouse") return;
    window.clearTimeout(holdTimer);
    const tap = performance.now() - touchDownAt < TAP_MS;
    touchHeld = false;
    if (tap && !touchOnControl && !onControl(e.target) && insideHero(e.clientX, e.clientY)) candy(e.clientX, e.clientY);
  }
  function onPointerCancel(e: PointerEvent) {
    if (e.pointerType === "mouse") return;
    window.clearTimeout(holdTimer);
    touchHeld = false;
  }
  function onPointerOut(e: PointerEvent) {
    if (e.pointerType === "mouse" && !e.relatedTarget) pointerOn = false;
  }
  function onScroll() {
    lastScrollAt = performance.now();
    scrollX = window.scrollX;
    scrollY = window.scrollY;
    if (scrollY <= height + 200) start();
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
    const key = `${Math.round(r.width)}x${Math.round(r.height)}`;
    if (key === lastSize) return;
    lastSize = key;
    void layout();
  });
  ro.observe(layer);
  // The logo image streams in (and may animate in) after the layer mounts.
  const relayouts = [400, 1200, 2800].map((ms) =>
    window.setTimeout(() => {
      if (!disposed) void layout();
    }, ms)
  );
  const logoImg = hero.querySelector<HTMLImageElement>('[data-testid="hero-logo"] img');
  const onLogoLoad = () => {
    if (!disposed) void layout();
  };
  logoImg?.addEventListener("load", onLogoLoad);

  const mo = new MutationObserver(() => {
    const q = readQuality();
    if (q === quality) return;
    quality = q;
    resizeCanvas();
    layoutKey = "";
    void layout();
    if (quality >= 3) {
      stop();
      still();
    }
  });
  if (article) mo.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });
  quality = readQuality();

  if (!reducedMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", onPointerCancel, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    document.addEventListener("pointerout", onPointerOut, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
  }
  void layout();

  return () => {
    disposed = true;
    stop();
    io.disconnect();
    ro.disconnect();
    mo.disconnect();
    relayouts.forEach((t) => window.clearTimeout(t));
    window.clearTimeout(holdTimer);
    logoImg?.removeEventListener("load", onLogoLoad);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerCancel);
    window.removeEventListener("click", onClick);
    document.removeEventListener("pointerout", onPointerOut);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
