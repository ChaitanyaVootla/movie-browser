/**
 * The shield on Captain America's logo: the loop, the input and the page's rules.
 *
 * Cost model: the two faces are painted once into sprites. One small canvas
 * (about three radii square) is redrawn only on frames where something moves:
 * while it spins, rings down or settles, and while the light on its metal
 * follows the pointer (about half a second after the pointer stops). Otherwise
 * it sleeps with no frames. Nothing in the frame loop or the input handlers
 * reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners
 * are passive on window, and a click on a control stays the control's.
 */

import { propDpr, sizeCanvas } from "../kit/canvas";
import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive } from "../kit/input";
import { watchLogoLedge } from "../kit/ledge";
import { createPropLoop } from "../kit/loop";

import { shieldScene, type ShieldScene } from "./layout";
import { drawShadow, drawShield, paintFace, type Sprites } from "./paint";
import type { ShieldParams } from "./params";
import { viewOf } from "./pose";
import { createShield, flatShield, nudge, shownPose, stepShield, strike, type Shield } from "./spin";

export interface ShieldParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  canvas: HTMLCanvasElement;
  params: ShieldParams;
  reducedMotion: boolean;
}

/** Development counters and shoot hooks (`window.__shield`). */
interface ShieldDebug {
  frames: number;
  workMs: number;
  mode: string;
  scene: () => ShieldScene | null;
  /** Strike it and stop `seconds` later (stills of the spin and the ring-down). */
  at: (seconds: number) => void;
  /** Lie it flat; with `seconds`, kick it up and stop that much later. */
  flat: (seconds?: number) => void;
}

/** Where the light sits when nobody is pointing: up and to the left (screen, y down). */
const REST_LIGHT = { x: -0.55, y: -0.62 };
const POINTER_REST_MS = 3500;
const SEED = 1771;

export function runShield(parts: ShieldParts): () => void {
  const { layer, section, article, canvas, params, reducedMotion } = parts;
  let shield: Shield = createShield();

  let scene: ShieldScene | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let sprites: Sprites | null = null;
  let dpr = 1;
  let paintKey = "";
  let cw = 0;
  let ch = 0;
  let pageLeft = 0;
  let pageTop = 0;
  let frozen = false;
  let movedAt = -1e9;
  let lastTouch = -1e9;
  let lastScrollY = window.scrollY;
  let px = 0;
  let py = 0;
  let pointerAt = 0;
  const light = { ...REST_LIGHT };
  const lightGoal = { ...REST_LIGHT };

  const debug: ShieldDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "lean",
          scene: () => scene,
          at: (seconds) => {
            shield = createShield();
            strike(shield);
            for (let t = 0; t < seconds; t += 1 / 120) stepShield(shield, 1 / 120);
            frozen = true;
            draw();
          },
          flat: (seconds) => {
            shield = flatShield();
            if (seconds !== undefined) {
              strike(shield);
              for (let t = 0; t < seconds; t += 1 / 120) stepShield(shield, 1 / 120);
            }
            frozen = true;
            draw();
          },
        }
      : null;
  if (debug) (window as unknown as { __shield?: ShieldDebug }).__shield = debug;

  // ---- drawing -------------------------------------------------------------------------
  function paint(): void {
    if (!scene) return;
    const want = propDpr(loop.level());
    const key = `${scene.R}@${want}`;
    if (key !== paintKey) {
      paintKey = key;
      const R = scene.R;
      cw = Math.ceil(R * 3.1);
      ch = Math.ceil(R * 3.05);
      const sized = sizeCanvas(canvas, cw, ch, want);
      ctx = sized?.ctx ?? null;
      dpr = sized?.size.dpr ?? want;
      const side = Math.ceil(R * 2 * dpr);
      const make = (face: "front" | "back"): HTMLCanvasElement => {
        const c = document.createElement("canvas");
        c.width = side;
        c.height = side;
        const g = c.getContext("2d");
        if (g) paintFace(g, side / 2, face, SEED);
        return c;
      };
      sprites = { front: make("front"), back: make("back"), side };
    }
    canvas.style.transform = `translate3d(${(scene.x - cw / 2).toFixed(1)}px, ${(scene.y - ch + scene.R * 0.3).toFixed(1)}px, 0)`;
  }

  function draw(): void {
    if (!scene || !ctx || !sprites) return;
    const R = scene.R;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    const view = viewOf(shownPose(shield));
    const x = cw / 2 + shield.dx * R;
    const y = ch - R * 0.3;
    drawShield(ctx, sprites, view, x, y - shield.lift * R, R, light);
    ctx.globalCompositeOperation = "destination-over";
    drawShadow(ctx, view, x, y, R, shield.lift);
    ctx.globalCompositeOperation = "source-over";
    if (debug) debug.mode = shield.phase;
  }

  // ---- layout --------------------------------------------------------------------------
  const ledge = watchLogoLedge(layer, section, () => measure(), { bust: "shield" });

  function measure(): void {
    const read = ledge.read();
    scene = shieldScene(read, params);
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    paint();
    draw();
    // Show it once the letters are known (or never will be), so it does not hop into place.
    if (read.settled) layer.dataset.on = "1";
  }

  // ---- the loop ------------------------------------------------------------------------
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
      if (now - movedAt > POINTER_REST_MS) {
        lightGoal.x = REST_LIGHT.x;
        lightGoal.y = REST_LIGHT.y;
      }
      const moving = stepShield(shield, dt);
      // The light eases to where the pointer is (about a third of a second).
      const k = Math.min(1, dt * 7);
      light.x += (lightGoal.x - light.x) * k;
      light.y += (lightGoal.y - light.y) * k;
      const lit = Math.abs(lightGoal.x - light.x) + Math.abs(lightGoal.y - light.y) > 0.004;
      shield.knocks = 0;
      draw();
      if (!moving && !lit && now - movedAt <= POINTER_REST_MS) {
        // Asleep; come back when the pointer has been still long enough for the light to go home.
        loop.sleepFor(POINTER_REST_MS - (now - movedAt) + 30);
      }
      return moving || lit;
    },
  });

  // ---- input ---------------------------------------------------------------------------
  function track(clientX: number, clientY: number): void {
    if (!scene) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (y > scene.height + 80) return;
    const now = performance.now();
    const R = scene.R;
    const cx = scene.x;
    const cy = scene.y - R;
    const dx = x - cx;
    const dy = y - cy;
    const d = Math.hypot(dx, dy);
    // The pointer is the light: its direction, weaker when it is right over the shield.
    const reach = Math.min(1, d / (R * 1.4));
    lightGoal.x = (dx / Math.max(1, d)) * reach;
    lightGoal.y = (dy / Math.max(1, d)) * reach;
    // A quick pass close by rocks it.
    const dtp = now - pointerAt;
    if (dtp > 4 && dtp < 80 && d < R * 1.7) {
      const speed = Math.hypot(x - px, y - py) / dtp;
      if (speed > 0.9) nudge(shield, Math.min(1.6, speed * 0.35));
    }
    px = x;
    py = y;
    pointerAt = now;
    movedAt = now;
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

  function hit(clientX: number, clientY: number, to: EventTarget | null): void {
    if (!scene || !loop.running() || frozen) return;
    if (isInteractiveTarget(to)) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (y < 0 || y > scene.height || x < 0 || x > scene.width) return;
    if (strike(shield)) loop.start();
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    hit(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return;
    hit(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    const y = window.scrollY;
    const d = y - lastScrollY;
    lastScrollY = y;
    if (!scene || Math.abs(d) < 3 || y > scene.height) return;
    nudge(shield, Math.min(1.1, Math.abs(d) * 0.03));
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
    ledge.dispose();
    unwatch();
    unlisten();
    if (debug) delete (window as unknown as { __shield?: ShieldDebug }).__shield;
  };
}
