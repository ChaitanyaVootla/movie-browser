/**
 * The seedling in its boot on WALL·E's logo: the loop, the input and the
 * page's rules.
 *
 * Cost model: the boot is painted once. The seedling is a small canvas (about
 * 180 x 150 px) redrawn only on frames where it moves: while it follows the
 * light (a second or two after the pointer stops), while a leaf unrolls,
 * during a breath of wind. Otherwise it sleeps; a timer wakes it for the next
 * breeze. Nothing in the frame loop or the input handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners
 * are passive on window, and a click on a control stays the control's.
 */

import { propDpr, sizeCanvas } from "../kit/canvas";
import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive } from "../kit/input";
import { letterTops, loadReadableCopy, readAlpha } from "../kit/logo-pixels";
import { createPropLoop } from "../kit/loop";
import { createRng, randomSeed } from "../kit/rng";

import { groundFromTops, measureSeedlingLogo, seedlingScene, type SeedlingScene } from "./layout";
import { BOOT_ASPECT, drawPlant, paintBoot } from "./paint";
import type { SeedlingParams } from "./params";
import { addLeaf, createPlant, gust, leafPoses, restLight, scrollPush, setLight, stemPoints, stepPlant, type Plant } from "./plant";

export interface SeedlingParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  boot: HTMLCanvasElement;
  plant: HTMLCanvasElement;
  params: SeedlingParams;
  reducedMotion: boolean;
  seed?: number;
}

/** Development counters and shoot hooks (`window.__seedling`). */
interface SeedlingDebug {
  frames: number;
  workMs: number;
  mode: string;
  leaves: number;
  scene: () => SeedlingScene | null;
  /** Add n leaves, fully grown (stills). */
  grow: (n: number) => void;
  /** Put the light at (dx, dy) stem units from the foot and settle. */
  light: (dx: number, dy: number) => void;
  /** Start a leaf and stop `share` of the way through its unrolling. */
  unroll: (share: number) => void;
}

const POINTER_REST_MS = 5000;

export function runSeedling(parts: SeedlingParts): () => void {
  const { layer, section, article, boot, plant: canvas, params, reducedMotion } = parts;
  const seed = parts.seed ?? randomSeed();
  const rng = createRng(seed);
  const plant: Plant = createPlant(params.leaves);

  let scene: SeedlingScene | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let dpr = 1;
  let paintKey = "";
  let cw = 0;
  let ch = 0;
  let pageLeft = 0;
  let pageTop = 0;
  let disposed = false;
  let frozen = false;
  let readable: HTMLImageElement | null | undefined;
  let readableFor = "";
  let tops: Float32Array | null = null;
  let topsKey = "";
  let movedAt = -1e9;
  let lit = false;
  let lastTouch = -1e9;
  let lastScrollY = window.scrollY;

  const debug: SeedlingDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "rest",
          leaves: plant.leaves.length,
          scene: () => scene,
          grow: (n) => {
            for (let i = 0; i < n; i++) addLeaf(plant, 1, scene?.maxLength);
            plant.length = plant.lengthGoal;
            draw();
          },
          light: (dx, dy) => {
            setLight(plant, dx, dy);
            for (let i = 0; i < 900; i++) stepPlant(plant, 1 / 60);
            frozen = true;
            draw();
          },
          unroll: (share) => {
            addLeaf(plant, 0, scene?.maxLength);
            for (let i = 0; i < Math.round(share * 78); i++) stepPlant(plant, 1 / 60);
            frozen = true;
            draw();
          },
        }
      : null;
  if (debug) (window as unknown as { __seedling?: SeedlingDebug }).__seedling = debug;

  // ---- drawing -------------------------------------------------------------------------
  function paint(): void {
    if (!scene) return;
    const want = propDpr(loop.level());
    const key = `${scene.H}@${want}@${scene.maxLength.toFixed(2)}`;
    if (key !== paintKey) {
      paintKey = key;
      const H = scene.H;
      const pad = Math.ceil(H * 0.25);
      const b = sizeCanvas(boot, Math.ceil(H * BOOT_ASPECT) + pad * 2, Math.ceil(H * 1.12) + pad, want);
      if (b) {
        b.ctx.translate(pad, pad);
        paintBoot(b.ctx, H, 10681);
      }
      boot.dataset.pad = String(pad);
      // The seedling's canvas: room for the longest stem leaning either way.
      const reach = scene.U * (scene.maxLength + 0.75);
      cw = Math.ceil(reach * 1.5);
      ch = Math.ceil(reach + 8);
      const p = sizeCanvas(canvas, cw, ch, want);
      ctx = p?.ctx ?? null;
      dpr = p?.size.dpr ?? want;
    }
    const pad = Number(boot.dataset.pad ?? 0);
    boot.style.transform = `translate3d(${(scene.bootLeft - pad).toFixed(1)}px, ${(scene.bootTop - pad).toFixed(1)}px, 0)`;
    canvas.style.transform = `translate3d(${(scene.footX - cw / 2).toFixed(1)}px, ${(scene.footY - ch + 6).toFixed(1)}px, 0)`;
  }

  function draw(): void {
    if (!scene || !ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.translate(cw / 2, ch - 6);
    const stem = stemPoints(plant);
    drawPlant(ctx, scene.U, stem, leafPoses(plant, stem));
    if (debug) debug.leaves = plant.leaves.length;
  }

  // ---- layout --------------------------------------------------------------------------
  function layout(): void {
    const m = measureSeedlingLogo(layer, section);
    const img = m.img;
    const src = img ? img.currentSrc || img.src : "";
    if (img && src && src !== readableFor) {
      readableFor = src;
      readable = undefined;
      topsKey = "";
      void loadReadableCopy(img, "seedling").then((copy) => {
        if (disposed || readableFor !== src) return;
        readable = copy;
        measure();
      });
    } else if (!img) readable = null;
    if (m.ink && readable) {
      const w = Math.max(8, Math.round(m.ink.width));
      const h = Math.max(8, Math.round(m.ink.height));
      const key = `${w}x${h}`;
      if (key !== topsKey) {
        topsKey = key;
        const alpha = readAlpha(readable, w, h);
        tops = alpha ? letterTops(alpha, w, h, { depth: 4 }) : null;
      }
    } else if (!readable) tops = null;
    // Where the sole will be: first without the ground, to know its span, then on the letters.
    const rough = seedlingScene(m.width, m.height, m.phone, params, m.ink, null);
    const ground = m.ink ? groundFromTops(tops, m.ink, rough.bootLeft + rough.H * 0.08, rough.bootLeft + rough.H * 1.2) : null;
    scene = seedlingScene(m.width, m.height, m.phone, params, m.ink, ground);
  }

  function measure(): void {
    if (disposed) return;
    layout();
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    paint();
    draw();
    // Show it once the letters are known (or never will be), so it does not hop into place.
    if (readable !== undefined) layer.dataset.on = "1";
  }

  // ---- the loop ------------------------------------------------------------------------
  function scheduleBreeze(): void {
    if (params.breeze <= 0) return;
    loop.sleepFor((5200 + rng() * 6000) / params.breeze, () => {
      if (lit && performance.now() - movedAt > POINTER_REST_MS) {
        lit = false;
        restLight(plant);
      }
      gust(plant, (rng() < 0.5 ? -1 : 1) * (0.9 + rng() * 1.3), 800 + rng() * 500);
    });
  }

  const loop = createPropLoop({
    section,
    article,
    reducedMotion,
    ready: () => !!scene,
    stats: debug,
    onLevel: (next, previous) => {
      if (next < 3 && (next >= 2) !== (previous >= 2)) {
        paint();
        draw();
      }
    },
    frame: (now, dt) => {
      if (frozen) return false;
      if (lit && now - movedAt > POINTER_REST_MS) {
        lit = false;
        restLight(plant);
      }
      const moving = stepPlant(plant, dt);
      draw();
      if (debug) debug.mode = moving ? "moving" : "rest";
      if (!moving) scheduleBreeze();
      return moving;
    },
  });

  // ---- input ---------------------------------------------------------------------------
  function track(clientX: number, clientY: number): void {
    if (!scene) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (y > scene.height + 80) return;
    movedAt = performance.now();
    lit = true;
    setLight(plant, (x - scene.footX) / scene.U, (y - scene.footY) / scene.U);
    if (!loop.queued()) loop.start();
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    track(e.clientX, e.clientY);
  }

  function onTouch(e: TouchEvent): void {
    const t = e.touches[0];
    if (!t) return;
    if (e.type === "touchstart") lastTouch = performance.now();
    track(t.clientX, t.clientY);
  }

  function sprout(clientX: number, clientY: number, to: EventTarget | null): void {
    if (!scene || !loop.running()) return;
    if (isInteractiveTarget(to)) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (y < 0 || y > scene.height || x < 0 || x > scene.width) return;
    addLeaf(plant, 0, scene.maxLength);
    loop.start();
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    sprout(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return;
    sprout(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    const y = window.scrollY;
    const d = y - lastScrollY;
    lastScrollY = y;
    if (!scene || Math.abs(d) < 2 || y > scene.height) return;
    scrollPush(plant, d);
    if (!loop.queued()) loop.start();
  }

  // ---- lifecycle -----------------------------------------------------------------------
  const unwatch = watchHeroLayout(section, measure);
  measure();
  const unlisten = reducedMotion
    ? () => undefined
    : listenPassive({
        pointermove: onPointerMove,
        pointerdown: onPointerDown,
        click: onClick,
        touchstart: onTouch,
        touchmove: onTouch,
        scroll: onScroll,
      });
  loop.start();

  return () => {
    disposed = true;
    loop.dispose();
    unwatch();
    unlisten();
    if (debug) delete (window as unknown as { __seedling?: SeedlingDebug }).__seedling;
  };
}
