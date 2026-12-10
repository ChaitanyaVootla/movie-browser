/**
 * The idol on its pedestal beside the Raiders logo: the loop, the input and
 * the page's rules.
 *
 * Cost model: the pedestal (three layers), the plate and the idol are painted
 * once. A frame moves them with transforms; it repaints only the idol's small
 * canvas when the torchlight on its gold moved, and the dust canvas while
 * grains are falling. At rest with the pointer still: no frames. Nothing in
 * the frame loop or the input handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners
 * are passive on window, and a click on a control stays the control's.
 */

import { propDpr, sizeCanvas, styleWriter } from "../kit/canvas";
import { isInteractiveTarget, isPhone, measureLogo, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive } from "../kit/input";
import { createPropLoop } from "../kit/loop";
import { createRng, randomSeed } from "../kit/rng";

import { idolScene, type IdolScene } from "./layout";
import { createIdol, grab, stepIdol, tremor, type Idol } from "./motion";
import { DRUM_H, IDOL_ASPECT, TOP_RY, drawGlint, paintIdol, paintPedestalBack, paintPedestalFront, paintPlate } from "./paint";
import type { IdolParams } from "./params";

export interface IdolParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  group: HTMLElement;
  back: HTMLCanvasElement;
  plate: HTMLCanvasElement;
  front: HTMLCanvasElement;
  idol: HTMLCanvasElement;
  dust: HTMLCanvasElement;
  params: IdolParams;
  reducedMotion: boolean;
  seed?: number;
}

/** Development counters and shoot hooks (`window.__idol`). */
interface IdolDebug {
  frames: number;
  workMs: number;
  mode: string;
  scene: () => IdolScene | null;
  /** Lift it and stop `seconds` later (stills). */
  at: (seconds: number) => void;
}

const POINTER_REST_MS = 2500;
const SEED = 85;

export function runIdol(parts: IdolParts): () => void {
  const { layer, section, article, group, back, plate, front, idol: idolCanvas, dust, params, reducedMotion } = parts;
  const rng = createRng(parts.seed ?? randomSeed());
  let idol: Idol = createIdol();

  let scene: IdolScene | null = null;
  let sprite: HTMLCanvasElement | null = null;
  let ictx: CanvasRenderingContext2D | null = null;
  let dctx: CanvasRenderingContext2D | null = null;
  let dpr = 1;
  let paintKey = "";
  let iw = 0;
  let ih = 0;
  let dw = 0;
  let dh = 0;
  let dustLeft = 0;
  let dustDirty = false;
  let pageLeft = 0;
  let pageTop = 0;
  let frozen = false;
  let movedAt = -1e9;
  let lastTouch = -1e9;
  let lastScrollY = window.scrollY;
  /** The torch: where on the idol (idol px from its top centre) and how strong; what was last drawn. */
  const glint = { x: 0, y: 0, k: 0 };
  const glintGoal = { x: 0, y: 0, k: 0 };
  let glintDrawn = "";

  const writeGroup = styleWriter(group, "transform");
  const writePlate = styleWriter(plate, "transform");
  const writeIdol = styleWriter(idolCanvas, "transform");

  const debug: IdolDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "seated",
          scene: () => scene,
          at: (seconds) => {
            idol = createIdol();
            grab(idol, rng);
            for (let t = 0; t < seconds; t += 1 / 60) step(1 / 60);
            frozen = true;
            apply();
            drawDust();
          },
        }
      : null;
  if (debug) (window as unknown as { __idol?: IdolDebug }).__idol = debug;

  // ---- drawing -------------------------------------------------------------------------
  function paint(): void {
    if (!scene) return;
    const want = propDpr(loop.level());
    const { H, W } = scene;
    const key = `${H}@${want}@${Math.round(scene.y - scene.ceiling)}`;
    if (key !== paintKey) {
      paintKey = key;
      const pad = Math.ceil(W * 0.12);
      const pw = Math.ceil(W * 2.1) + pad * 2;
      const ph = Math.ceil(W * (DRUM_H + TOP_RY * 2.2)) + pad * 2;
      const top = pad + Math.ceil(W * TOP_RY);
      for (const [canvas, fn] of [
        [back, (g: CanvasRenderingContext2D) => paintPedestalBack(g, W, SEED)],
        [plate, (g: CanvasRenderingContext2D) => paintPlate(g, W, SEED)],
        [front, (g: CanvasRenderingContext2D) => paintPedestalFront(g, W, SEED)],
      ] as const) {
        const sized = sizeCanvas(canvas, pw, ph, want);
        if (sized) {
          sized.ctx.translate(pw / 2, top);
          fn(sized.ctx);
        }
      }
      group.dataset.ox = String(pw / 2);
      group.dataset.oy = String(top);
      // The idol: a sprite painted once, and the canvas on screen (sprite + torchlight).
      iw = Math.ceil(H * IDOL_ASPECT) + 8;
      ih = Math.ceil(H * 1.04) + 6;
      const sized = sizeCanvas(idolCanvas, iw, ih, want);
      ictx = sized?.ctx ?? null;
      dpr = sized?.size.dpr ?? want;
      sprite = document.createElement("canvas");
      sprite.width = Math.ceil(iw * dpr);
      sprite.height = Math.ceil(ih * dpr);
      const sg = sprite.getContext("2d");
      if (sg) {
        sg.setTransform(dpr, 0, 0, dpr, 0, 0);
        sg.translate(iw / 2, 4);
        paintIdol(sg, H, SEED);
      }
      glintDrawn = "";
      // The dust: from the roof down past the pedestal's top.
      dw = Math.ceil(W * 3.4);
      dh = Math.ceil(scene.y - scene.ceiling + H * 1.25);
      const ds = sizeCanvas(dust, dw, dh, Math.min(want, 1.5));
      dctx = ds?.ctx ?? null;
      dustLeft = ds?.size.dpr ?? 1;
    }
    const ox = Number(group.dataset.ox ?? 0);
    const oy = Number(group.dataset.oy ?? 0);
    // Canvases inside the group are placed relative to the pedestal's top centre.
    back.style.transform = front.style.transform = `translate3d(${-ox}px, ${-oy}px, 0)`;
    dust.style.transform = `translate3d(${(scene.x - dw / 2).toFixed(1)}px, ${scene.ceiling}px, 0)`;
    apply();
    drawIdol();
  }

  function apply(): void {
    if (!scene) return;
    const { H, W } = scene;
    const ox = Number(group.dataset.ox ?? 0);
    const oy = Number(group.dataset.oy ?? 0);
    const sx = idol.shake ? Math.sin(performance.now() * 0.09) * idol.shake * 1.4 : 0;
    const sy = idol.shake ? Math.cos(performance.now() * 0.13) * idol.shake * 0.9 : 0;
    writeGroup(`translate3d(${(scene.x + sx).toFixed(2)}px, ${(scene.y + sy).toFixed(2)}px, 0)`);
    const sink = idol.sink * H;
    writePlate(`translate3d(${-ox}px, ${(-oy + sink).toFixed(2)}px, 0)`);
    // Seated, it rides the plate; lifted, it is free of it.
    const seatedSink = idol.lift < 0.02 ? sink : sink * Math.max(0, 1 - idol.lift / 0.12);
    const y = -H * 0.985 - idol.lift * H + seatedSink - 4 + W * TOP_RY * 0.06;
    writeIdol(`translate3d(${(-iw / 2 + idol.tilt * H * 0.5).toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${idol.tilt.toFixed(4)}rad)`);
    if (debug) debug.mode = idol.phase;
  }

  function drawIdol(): void {
    if (!ictx || !sprite || !scene) return;
    const key = `${glint.x.toFixed(0)},${glint.y.toFixed(0)},${glint.k.toFixed(2)}`;
    if (key === glintDrawn) return;
    glintDrawn = key;
    ictx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ictx.clearRect(0, 0, iw, ih);
    ictx.drawImage(sprite, 0, 0, iw, ih);
    ictx.translate(iw / 2, 4);
    drawGlint(ictx, scene.H, glint.x, glint.y, glint.k);
  }

  function drawDust(): void {
    if (!dctx || !scene) return;
    if (!idol.grains.length && !dustDirty) return;
    const { H } = scene;
    dctx.setTransform(dustLeft, 0, 0, dustLeft, 0, 0);
    dctx.clearRect(0, 0, dw, dh);
    dustDirty = idol.grains.length > 0;
    const cx = dw / 2;
    const cy = scene.y - scene.ceiling;
    for (const g of idol.grains) {
      const x = cx + g.x * H;
      const y = cy + g.y * H;
      if (g.kind === 2) {
        dctx.fillStyle = `rgba(196, 176, 140, ${(0.16 * Math.max(0, g.life)).toFixed(3)})`;
        dctx.beginPath();
        dctx.arc(x, y, g.r * H, 0, Math.PI * 2);
        dctx.fill();
      } else if (g.kind === 1) {
        dctx.fillStyle = "rgba(120, 108, 88, 0.95)";
        dctx.beginPath();
        dctx.arc(x, y, Math.max(1, g.r * H), 0, Math.PI * 2);
        dctx.fill();
      } else {
        // Sand: a short streak along its fall.
        const len = Math.min(H * 0.09, g.vy * H * 0.022);
        dctx.strokeStyle = "rgba(214, 192, 150, 0.62)";
        dctx.lineWidth = Math.max(0.8, g.r * H * 1.5);
        dctx.beginPath();
        dctx.moveTo(x, y - len);
        dctx.lineTo(x, y);
        dctx.stroke();
      }
    }
  }

  function step(dt: number): boolean {
    if (!scene) return false;
    const { H, W } = scene;
    return stepIdol(idol, dt, rng, (W * 2.4) / H, (scene.y - scene.ceiling) / H, params.dust);
  }

  // ---- layout --------------------------------------------------------------------------
  function measure(): void {
    const origin = layer.getBoundingClientRect();
    const logo = measureLogo(section, origin, 8);
    scene = idolScene(Math.max(1, origin.width), Math.max(1, origin.height), isPhone(), logo, params);
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    paint();
    if (logo) layer.dataset.on = "1";
  }

  // ---- the loop ------------------------------------------------------------------------
  const loop = createPropLoop({
    section,
    article,
    reducedMotion,
    ready: () => !!scene,
    stats: debug,
    onLevel: (next, previous) => {
      if (next < 3 && (next >= 2) !== (previous >= 2)) paint();
    },
    frame: (now, dt) => {
      if (frozen) return false;
      if (now - movedAt > POINTER_REST_MS) glintGoal.k = 0;
      const moving = step(dt);
      const k = Math.min(1, dt * 6);
      glint.x += (glintGoal.x - glint.x) * k;
      glint.y += (glintGoal.y - glint.y) * k;
      glint.k += (glintGoal.k - glint.k) * k;
      const lit = Math.abs(glintGoal.x - glint.x) + Math.abs(glintGoal.y - glint.y) > 0.6 || Math.abs(glintGoal.k - glint.k) > 0.02;
      apply();
      drawIdol();
      drawDust();
      if (!moving && !lit && glintGoal.k > 0) loop.sleepFor(POINTER_REST_MS - (now - movedAt) + 30);
      return moving || lit;
    },
  });

  // ---- input ---------------------------------------------------------------------------
  function track(clientX: number, clientY: number): void {
    if (!scene) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (y > scene.height + 80) return;
    const { H } = scene;
    // The idol's middle on screen.
    const ix = scene.x;
    const iy = scene.y - H * (0.5 + idol.lift);
    const dx = x - ix;
    const dy = y - iy;
    const d = Math.hypot(dx, dy);
    // The torch's spot on the gold: toward the pointer, never off the figure.
    const reach = Math.min(1, d / (H * 1.2));
    glintGoal.x = (dx / Math.max(1, d)) * reach * H * 0.24;
    glintGoal.y = H * 0.42 + (dy / Math.max(1, d)) * reach * H * 0.3;
    glintGoal.k = Math.max(0, 1 - d / (H * 5));
    idol.lean = Math.max(-1, Math.min(1, dx / (H * 3)));
    movedAt = performance.now();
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

  function take(clientX: number, clientY: number, to: EventTarget | null): void {
    if (!scene || !loop.running() || frozen) return;
    if (isInteractiveTarget(to)) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (y < 0 || y > scene.height || x < 0 || x > scene.width) return;
    if (grab(idol, rng)) loop.start();
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    take(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return;
    take(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    const y = window.scrollY;
    const d = y - lastScrollY;
    lastScrollY = y;
    if (!scene || Math.abs(d) < 3 || y > scene.height) return;
    tremor(idol, rng, Math.abs(d) / 80);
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
    loop.dispose();
    unwatch();
    unlisten();
    if (debug) delete (window as unknown as { __idol?: IdolDebug }).__idol;
  };
}
