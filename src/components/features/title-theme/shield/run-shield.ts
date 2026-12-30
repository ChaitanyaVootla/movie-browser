/**
 * The shield on Captain America's logo: the loop, the input and the page's rules.
 *
 * Cost model: the crates and the shield's two faces are painted once. One
 * small canvas (about three radii square) is redrawn only on frames where the
 * shield's pose or the light on it changes: while it is lifted, thrown and
 * caught, and while the light follows the pointer (about half a second after
 * the pointer stops). Its flight across the hero is a CSS transform of that
 * canvas. Otherwise it sleeps with no frames. Nothing in the frame loop or the input handlers
 * reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners
 * are passive on window, and a click on a control stays the control's.
 */

import { PAINTED_ONCE } from "../kit/link";
import { propDpr, sizeCanvas, styleWriter } from "../kit/canvas";
import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive } from "../kit/input";
import { watchLogoLedge } from "../kit/ledge";
import { createPropLoop } from "../kit/loop";

import { shieldScene, type ShieldScene } from "./layout";
import { drawShadow, drawShield, paintFace, type Sprites } from "./paint";
import type { ShieldParams } from "./params";
import { viewOf } from "./pose";
import { STACK, paintCrates } from "./crates";
import { createShield, nudge, shownPose, stepShield, strike, type Shield } from "./throw";

export interface ShieldParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  canvas: HTMLCanvasElement;
  crates: HTMLCanvasElement;
  params: ShieldParams;
  reducedMotion: boolean;
}

/** Development counters and shoot hooks (`window.__shield`). */
interface ShieldDebug {
  frames: number;
  workMs: number;
  mode: string;
  scene: () => ShieldScene | null;
  /** Throw it and stop `seconds` later (stills of the lift, the hold and the flight). */
  at: (seconds: number) => void;
}

/** Where the light sits when nobody is pointing: up and to the left (screen, y down). */
const REST_LIGHT = { x: -0.55, y: -0.62 };
const POINTER_REST_MS = 3500;
const SEED = 1771;

export function runShield(parts: ShieldParts): () => void {
  const { layer, section, article, canvas, crates, params, reducedMotion } = parts;
  const write = styleWriter(canvas, "transform");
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
            if (!scene) return;
            shield = createShield();
            strike(shield);
            for (let t = 0; t < seconds; t += 1 / 120) stepShield(shield, 1 / 120, scene.to);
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
        const g = c.getContext("2d", PAINTED_ONCE);
        if (g) paintFace(g, side / 2, face, SEED);
        return c;
      };
      sprites = { front: make("front"), back: make("back"), side };
      // The crates, once.
      const pad = Math.ceil(R * 0.2);
      const sw = Math.ceil(STACK.w * R) + pad * 2;
      const sh = Math.ceil(STACK.h * R) + pad * 2;
      crates.getContext("2d", PAINTED_ONCE);
      const stack = sizeCanvas(crates, sw, sh, want);
      if (stack) {
        stack.ctx.translate(pad, sh - pad);
        paintCrates(stack.ctx, R, SEED);
      }
      crates.dataset.pad = String(pad);
      crates.dataset.h = String(sh);
      canvas.style.transformOrigin = `${(cw / 2).toFixed(1)}px ${(ch - R * 0.3).toFixed(1)}px`;
    }
    const pad = Number(crates.dataset.pad ?? 0);
    crates.style.transform = `translate3d(${(scene.left - pad).toFixed(1)}px, ${(scene.ground + pad - Number(crates.dataset.h ?? 0)).toFixed(1)}px, 0)`;
    place();
  }

  /** Moves the shield's canvas to where the shield is (its flight is this transform). */
  function place(): void {
    if (!scene) return;
    const R = scene.R;
    const x = scene.x + shield.ox * R - cw / 2;
    const y = scene.y + shield.oy * R - ch + R * 0.3;
    write(`translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${shield.scale.toFixed(3)})`);
  }

  function draw(): void {
    if (!scene || !ctx || !sprites) return;
    const R = scene.R;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    const view = viewOf(shownPose(shield));
    const x = cw / 2;
    const y = ch - R * 0.3;
    drawShield(ctx, sprites, view, x, y, R, light);
    // Its shadow on the crate, while it is on or just above it.
    if (shield.phase !== "fly" && shield.oy > -0.5) {
      ctx.globalCompositeOperation = "destination-over";
      drawShadow(ctx, view, x, y - shield.oy * R, R, -shield.oy);
      ctx.globalCompositeOperation = "source-over";
    }
    place();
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
      const moving = scene ? stepShield(shield, dt, scene.to) : false;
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
    const cx = scene.x + shield.ox * R;
    const cy = scene.y + shield.oy * R - R;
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
