/**
 * The enchanted rose beside Beauty and the Beast's logo: the loop, the input
 * and the page's rules.
 *
 * Cost model: four small stacked canvases. The plinth and rose, the glass,
 * and the reflections are painted once; the loose petals are redrawn only
 * while one is falling or fading. The reflections' layer slides a few pixels
 * with the pointer (a transform), eased, and the loop sleeps once it has
 * caught up. A timer wakes it for the next petal. Nothing in the frame loop
 * or the input handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners
 * are passive on window, and a click on a control stays the control's.
 */

import { propDpr, sizeCanvas, styleWriter } from "../kit/canvas";
import { clamp } from "../kit/geometry";
import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive } from "../kit/input";
import { createPropLoop } from "../kit/loop";
import { createRng, randomSeed } from "../kit/rng";

import { drawPetals, paintBack, paintGlass, paintShine, ROSE_BOX } from "./draw";
import { measureRoseScene, type RoseScene } from "./layout";
import type { RoseParams } from "./params";
import { attached, createPetals, dropPetal, nextFadeIn, stepPetals, type Petal } from "./petals";

export interface RoseParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  stack: HTMLElement;
  back: HTMLCanvasElement;
  live: HTMLCanvasElement;
  glass: HTMLCanvasElement;
  shine: HTMLCanvasElement;
  params: RoseParams;
  reducedMotion: boolean;
  seed?: number;
}

/** Development counters and shoot hooks (`window.__rose`). */
interface RoseDebug {
  frames: number;
  workMs: number;
  falls: number;
  attached: number;
  scene: () => RoseScene | null;
  /** Let one go. */
  drop: () => void;
  /** Let one go and stop it `s` seconds into its fall (stills). */
  dropAt: (s: number) => void;
  /** Slide the reflections as if the pointer were at this share (-1..1) of the way across. */
  shineAt: (v: number) => void;
}

export function runRose(parts: RoseParts): () => void {
  const { layer, section, article, stack, back, live, glass, shine, params, reducedMotion } = parts;
  const rng = createRng(parts.seed ?? randomSeed());
  const setStack = styleWriter(stack, "transform");
  const setShine = styleWriter(shine, "transform");

  let scene: RoseScene | null = null;
  let liveCtx: CanvasRenderingContext2D | null = null;
  let paintKey = "";
  let dpr = 1;
  let pageLeft = 0;
  let pageTop = 0;
  let disposed = false;
  let ready = false;
  let frozen = false;

  const petals: Petal[] = createPetals();
  let lastStep = 0;
  let nextFall = 0;
  // Where the reflections are (-1..1 across, -1..1 up and down) and where they are going.
  let sx = 0;
  let sy = 0;
  let tx = 0;
  let ty = 0;
  let lastTouch = -1e9;

  const debug: RoseDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          falls: 0,
          attached: petals.length,
          scene: () => scene,
          drop: () => drop(),
          dropAt: (s) => {
            frozen = false;
            dropPetal(petals, rng);
            for (let t = 0; t < s; t += 1 / 60) stepPetals(petals, 1 / 60);
            frozen = true;
            renderPetals();
          },
          shineAt: (v) => {
            sx = tx = v;
            placeShine();
          },
        }
      : null;
  if (debug) (window as unknown as { __rose?: RoseDebug }).__rose = debug;

  // ---- drawing -----------------------------------------------------------------------
  function paint(): void {
    if (!scene) return;
    dpr = propDpr(loop.level());
    const key = `${scene.H}@${dpr}`;
    if (key === paintKey) return;
    paintKey = key;
    const H = scene.H;
    const cw = Math.ceil(ROSE_BOX.w * H);
    const ch = Math.ceil(ROSE_BOX.h * H);
    const prep = (c: HTMLCanvasElement): CanvasRenderingContext2D | null => {
      const sized = sizeCanvas(c, cw, ch, dpr);
      if (!sized) return null;
      dpr = sized.size.dpr;
      sized.ctx.translate(ROSE_BOX.ox * H, ROSE_BOX.oy * H);
      sized.ctx.scale(H, H);
      return sized.ctx;
    };
    const b = prep(back);
    if (b) paintBack(b);
    const g = prep(glass);
    if (g) paintGlass(g);
    const s = prep(shine);
    if (s) paintShine(s);
    liveCtx = prep(live);
    stack.style.width = `${cw}px`;
    stack.style.height = `${ch}px`;
    renderPetals();
  }

  function renderPetals(): void {
    if (!scene || !liveCtx) return;
    const H = scene.H;
    liveCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    liveCtx.clearRect(0, 0, ROSE_BOX.w * H + 1, ROSE_BOX.h * H + 1);
    liveCtx.translate(ROSE_BOX.ox * H, ROSE_BOX.oy * H);
    liveCtx.scale(H, H);
    drawPetals(liveCtx, petals);
    if (debug) debug.attached = attached(petals);
  }

  function placeShine(): void {
    if (!scene) return;
    setShine(`translate3d(${(sx * scene.H * 0.03).toFixed(2)}px, ${(sy * scene.H * 0.045).toFixed(2)}px, 0)`);
  }

  // ---- behaviour ------------------------------------------------------------------------
  function drop(): boolean {
    if (frozen) return false;
    const p = dropPetal(petals, rng);
    if (!p) {
      // Nothing left to give: the bloom only brightens.
      pulse();
      return false;
    }
    if (debug) debug.falls++;
    pulse();
    loop.start();
    return true;
  }

  let pulseTimer = 0;
  function pulse(): void {
    layer.dataset.pulse = "1";
    window.clearTimeout(pulseTimer);
    pulseTimer = window.setTimeout(() => {
      layer.dataset.pulse = "0";
    }, 900);
  }

  function scheduleFall(now: number): void {
    if (params.fall <= 0) return;
    nextFall = now + (11000 + rng() * 9000) / params.fall;
  }

  /** Sleep until the next thing happens on its own: a petal lets go, or one on the plinth fades. */
  function rest(now: number): void {
    const fade = nextFadeIn(petals) * 1000;
    const fall = params.fall > 0 ? Math.max(0, nextFall - now) : Infinity;
    const ms = Math.min(fade, fall);
    if (Number.isFinite(ms)) loop.sleepFor(ms + 30);
  }

  // ---- layout --------------------------------------------------------------------------
  function measure(): void {
    if (disposed) return;
    scene = measureRoseScene(layer, section, params);
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    paint();
    const H = scene.H;
    setStack(`translate3d(${(scene.x - ROSE_BOX.ox * H).toFixed(1)}px, ${(scene.y - ROSE_BOX.oy * H).toFixed(1)}px, 0)`);
    placeShine();
    if (!ready) {
      ready = true;
      layer.dataset.on = "1";
      const now = performance.now();
      if (reducedMotion) {
        // The composed still: one petal on its way down, one already on the plinth.
        dropPetal(petals, rng);
        for (let t = 0; t < 9; t += 1 / 60) stepPetals(petals, 1 / 60);
        dropPetal(petals, rng);
        for (let t = 0; t < 1.7; t += 1 / 60) stepPetals(petals, 1 / 60);
        renderPetals();
      } else {
        nextFall = now + 4200 + rng() * 2500;
        rest(now);
      }
    }
  }

  // ---- the loop ------------------------------------------------------------------------
  const loop = createPropLoop({
    section,
    article,
    reducedMotion,
    ready: () => ready && !!scene,
    stats: debug,
    onLevel: (next, previous) => {
      if (next < 3 && (next >= 2) !== (previous >= 2)) paint();
      layer.dataset.still = next >= 3 ? "1" : "0";
    },
    frame: (now, dt) => {
      if (frozen) return false;
      // Time that passed asleep still ages the petals on the plinth.
      const real = lastStep ? (now - lastStep) / 1000 : dt;
      lastStep = now;
      if (real > dt + 0.05) for (const p of petals) if (p.state === "lying") p.t += real - dt;
      if (params.fall > 0 && now >= nextFall) {
        if (attached(petals) > 2) drop();
        scheduleFall(now);
      }
      const moving = stepPetals(petals, dt);
      if (moving) renderPetals();
      const k = Math.min(1, dt * 5);
      sx += (tx - sx) * k;
      sy += (ty - sy) * k;
      const sliding = Math.abs(tx - sx) > 0.004 || Math.abs(ty - sy) > 0.004;
      placeShine();
      if (!moving && !sliding) rest(now);
      return moving || sliding;
    },
  });

  // ---- input ---------------------------------------------------------------------------
  function aim(clientX: number): void {
    if (!scene) return;
    const x = clientX + window.scrollX - pageLeft;
    // The room's reflections slide the other way from the eye.
    tx = clamp(-(x - scene.x) / (scene.width * 0.5), -1, 1);
    if (ready && !loop.queued()) loop.start();
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    aim(e.clientX);
  }

  function onTouch(e: TouchEvent): void {
    const t = e.touches[0];
    if (!t) return;
    if (e.type === "touchstart") lastTouch = performance.now();
    aim(t.clientX);
  }

  function press(clientX: number, clientY: number, to: EventTarget | null): void {
    if (!scene || !ready || !loop.running() || isInteractiveTarget(to)) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (y < 0 || y > scene.height || x < 0 || x > scene.width) return;
    drop();
    scheduleFall(performance.now());
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    press(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return;
    press(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    // The page moving: the reflections ride up the glass with it.
    ty = clamp(-window.scrollY / 260, -1, 0);
    if (ready && !loop.queued()) loop.start();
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
  const io = new IntersectionObserver((entries) => {
    layer.dataset.away = entries.some((e) => e.isIntersecting) ? "0" : "1";
  });
  io.observe(section);

  return () => {
    disposed = true;
    loop.dispose();
    unwatch();
    unlisten();
    io.disconnect();
    window.clearTimeout(pulseTimer);
    if (debug) delete (window as unknown as { __rose?: RoseDebug }).__rose;
  };
}
