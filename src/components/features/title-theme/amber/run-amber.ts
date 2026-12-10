/**
 * The amber beside the Jurassic Park logo: the loop, the input and the page's
 * rules (pause off screen and in hidden tabs, the frame-time governor, reduced
 * motion), all from the shared kit.
 *
 * Cost model: the stone is painted twice, once (dark and lit); a frame eases the
 * light and writes a handful of transforms and opacities: the round window that
 * shows the lit stone (a masked box moved by transform, the lit picture inside
 * it moved back), the halo and the light's own disc. It stops as soon as the
 * light has arrived; a timer wakes it for the next pass. Nothing in the frame
 * loop reads layout. The resting glow (a faint light always behind the stone,
 * breathing and wandering) is a CSS animation on the compositor: no frames here.
 */

import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive } from "../kit/input";
import { createPropLoop } from "../kit/loop";
import { propDpr, styleWriter } from "../kit/canvas";
import { between, createRng, randomSeed } from "../kit/rng";
import { rectContains } from "../kit/geometry";

import { measureAmberScene, type AmberScene } from "./layout";
import { behind, createLight, flare, passAt, stepLight, type Pass } from "./light";
import { paintDark, paintGlow, paintLit, type StoneSprite } from "./paint";
import type { AmberParams } from "./params";

export interface AmberParts {
  layer: HTMLElement;
  section: HTMLElement;
  article: HTMLElement | null;
  torch: HTMLCanvasElement;
  halo: HTMLCanvasElement;
  dark: HTMLCanvasElement;
  reveal: HTMLElement;
  lit: HTMLCanvasElement;
  /** The resting glow: a masked box (CSS-animated) and its own copy of the lit picture. */
  ember: HTMLElement;
  emberLit: HTMLCanvasElement;
  params: AmberParams;
  reducedMotion: boolean;
  seed?: number;
}

type Mode = "idle" | "pass" | "held" | "flare";

interface AmberDebug {
  frames: number;
  workMs: number;
  mode: Mode;
  lit: number;
  passes: number;
  flares: number;
  scene: () => AmberScene | null;
  /** Shoot scripts: put the light at an offset from the stone's centre (stone widths), flare, or start a pass. */
  lightAt: (dx: number, dy: number, strength?: number) => void;
  flare: () => void;
  pass: () => void;
}

const FLARE_S = 2.6;
/** A resting pointer far from the stone stops being a torch after this long. */
const POINTER_IDLE_MS = 3500;
const TOUCH_HOLD_MS = 2600;

export function runAmber(parts: AmberParts): () => void {
  const { layer, section, article, params, reducedMotion } = parts;
  const rng = createRng(parts.seed ?? randomSeed());
  let scene: AmberScene | null = null;
  let sprite: StoneSprite | null = null;
  const light = createLight(0, 0);
  let placed = false;
  let mode: Mode = "idle";
  let pass: Pass | null = null;
  let flareAt = 0;
  let paintedKey = "";
  let pageLeft = 0;
  let pageTop = 0;
  let disposed = false;
  let idleTimer = 0;
  let lastTouch = -1e9;
  let lastScrollPass = -1e9;
  let haloSize = 0;
  let torchSize = 0;
  let frozen = false; // a shoot script set the light by hand

  const debug: AmberDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "idle",
          lit: 0,
          passes: 0,
          flares: 0,
          scene: () => scene,
          lightAt: (dx, dy, strength = 1) => {
            const sc = scene;
            if (!sc) return;
            frozen = true;
            loop.cancelSleep();
            window.clearTimeout(idleTimer);
            mode = "held";
            light.x = light.tx = sc.x + dx * sc.W;
            light.y = light.ty = sc.y + dy * sc.W;
            light.i = light.ti = strength;
            light.k = light.tk = 1;
            apply();
          },
          flare: () => startFlare(performance.now()),
          pass: () => startPass(performance.now()),
        }
      : null;
  if (debug) (window as unknown as { __amber?: AmberDebug }).__amber = debug;

  const wReveal = styleWriter(parts.reveal, "transform");
  const wRevealO = styleWriter(parts.reveal, "opacity");
  const wLit = styleWriter(parts.lit, "transform");
  const wHaloO = styleWriter(parts.halo, "opacity");
  const wTorch = styleWriter(parts.torch, "transform");
  const wTorchO = styleWriter(parts.torch, "opacity");

  function paint(): void {
    const sc = scene;
    if (!sc) return;
    const dpr = propDpr(loop.level());
    const key = `${sc.W}|${Math.round(sc.R)}@${dpr}`;
    if (key === paintedKey) return;
    paintedKey = key;
    sprite = paintDark(parts.dark, sc.W, dpr);
    paintLit(parts.lit, sc.W, dpr);
    paintLit(parts.emberLit, sc.W, dpr);
    haloSize = Math.round(sc.W * 2.7);
    torchSize = Math.round(sc.R * 2.6);
    paintGlow(parts.halo, haloSize, dpr, "halo");
    paintGlow(parts.torch, torchSize, dpr, "torch");
    parts.reveal.style.width = parts.reveal.style.height = `${(sc.R * 2).toFixed(1)}px`;
  }

  function measure(): void {
    if (disposed) return;
    scene = measureAmberScene(layer, section, params);
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    paint();
    const sc = scene;
    if (sprite) {
      parts.dark.style.transform = `translate(${(sc.x - sprite.cx).toFixed(1)}px, ${(sc.y - sprite.cy).toFixed(1)}px)`;
      parts.halo.style.transform = `translate(${(sc.x - haloSize / 2).toFixed(1)}px, ${(sc.y - haloSize / 2).toFixed(1)}px)`;
    }
    if (sprite) {
      // The resting glow sits behind the insect; CSS breathes and wanders it (see amber.module.css).
      const r = sc.W * 0.56;
      const ex = sc.x - sc.W * 0.02 - r;
      const ey = sc.y - sc.W * 0.03 - r;
      const e = parts.ember.style;
      e.width = e.height = `${(r * 2).toFixed(1)}px`;
      e.left = `${ex.toFixed(1)}px`;
      e.top = `${ey.toFixed(1)}px`;
      e.setProperty("--d", `${(sc.W * 0.13).toFixed(1)}px`);
      parts.emberLit.style.left = `${(sc.x - sprite.cx - ex).toFixed(1)}px`;
      parts.emberLit.style.top = `${(sc.y - sprite.cy - ey).toFixed(1)}px`;
    }
    if (!placed) {
      placed = true;
      light.x = light.tx = sc.x - sc.W * 1.4;
      light.y = light.ty = sc.y + sc.W * 0.3;
    }
    if (reducedMotion) {
      // One composed still: only the faint resting glow (CSS, not animated), the insect just showing.
      light.i = light.ti = 0;
    }
    apply();
  }

  function apply(): void {
    const sc = scene;
    const sp = sprite;
    if (!sc || !sp) return;
    const R = sc.R;
    const k = light.k;
    const lit = light.i * behind(light, sc.x, sc.y, sc.W, 1.2 * k);
    wRevealO(light.i.toFixed(3));
    if (light.i > 0.002) {
      wReveal(`translate3d(${(light.x - R).toFixed(1)}px, ${(light.y - R).toFixed(1)}px, 0) scale(${k.toFixed(4)})`);
      // The lit picture stays on the stone while its window moves and opens.
      const qx = R + (sc.x - sp.cx - light.x) / k;
      const qy = R + (sc.y - sp.cy - light.y) / k;
      wLit(`translate(${qx.toFixed(2)}px, ${qy.toFixed(2)}px) scale(${(1 / k).toFixed(5)})`);
    }
    wHaloO((lit * 0.95).toFixed(3));
    // The torch's own disc shows only near the stone, so it never washes over the title.
    const near = light.i * behind(light, sc.x, sc.y, sc.W, 2.4) * (1 - lit * 0.5);
    wTorchO((near * 0.6).toFixed(3));
    if (near > 0.002) wTorch(`translate3d(${(light.x - torchSize / 2).toFixed(1)}px, ${(light.y - torchSize / 2).toFixed(1)}px, 0)`);
    if (debug) {
      debug.mode = mode;
      debug.lit = lit;
    }
  }

  // ---- the light's own passes -----------------------------------------------------------
  function startPass(now: number): void {
    const sc = scene;
    if (!sc || mode === "held" || mode === "flare" || !loop.running()) return;
    frozen = false;
    const fromLeft = rng() < 0.65;
    const s = fromLeft ? 1 : -1;
    pass = { t0: now, dur: between(rng, 3.4, 4.4), x0: -1.25 * s, y0: between(rng, 0.1, 0.4), x1: 1.25 * s, y1: between(rng, -0.35, 0.05), bow: between(rng, -0.12, 0.05) };
    mode = "pass";
    light.k = light.tk = 1;
    if (debug) debug.passes++;
    loop.cancelSleep();
    loop.start();
  }

  function rest(): void {
    mode = "idle";
    pass = null;
    light.ti = 0;
    light.tk = 1;
  }

  function startFlare(now: number): void {
    const sc = scene;
    if (!sc || !loop.running()) return;
    frozen = false;
    window.clearTimeout(idleTimer);
    mode = "flare";
    pass = null;
    flareAt = now;
    light.tx = sc.x - sc.W * 0.03;
    light.ty = sc.y - sc.W * 0.02;
    light.ti = 1;
    if (debug) debug.flares++;
    loop.cancelSleep();
    loop.start();
  }

  const loop = createPropLoop({
    section,
    article,
    reducedMotion,
    ready: () => !!scene,
    stats: debug,
    onLevel: () => {
      paint();
      measure();
    },
    frame: (now, dt) => {
      const sc = scene;
      if (!sc || frozen) return false;
      let busy = false;
      if (mode === "pass" && pass) {
        const p = passAt(pass, now, sc.x, sc.y, sc.W);
        light.x = light.tx = p.x;
        light.y = light.ty = p.y;
        light.i = light.ti = p.i;
        busy = !p.done;
        if (p.done) rest();
      } else {
        if (mode === "flare") {
          const f = flare((now - flareAt) / 1000, FLARE_S);
          light.tk = f.k;
          busy = !f.done;
          if (f.done) {
            // The light goes out slowly unless a pointer is still holding it there.
            rest();
          }
        }
        busy = stepLight(light, dt) || busy;
      }
      apply();
      if (busy) return true;
      if (mode === "idle") loop.sleepFor(between(rng, params.rest * 0.75, params.rest * 1.25) * 1000, () => (mode === "idle" ? startPass(performance.now()) : undefined));
      return false;
    },
  });

  // ---- input --------------------------------------------------------------------------
  const toLayer = (clientX: number, clientY: number) => ({ x: clientX + window.scrollX - pageLeft, y: clientY + window.scrollY - pageTop });

  function inHero(x: number, y: number): boolean {
    const sc = scene;
    return !!sc && x >= 0 && x <= sc.width && y >= -20 && y <= sc.height + 60;
  }

  /** The pointer (or a finger) is the torch. */
  function hold(x: number, y: number, releaseAfter: number): void {
    const sc = scene;
    if (!sc || mode === "flare") return;
    frozen = false;
    if (mode !== "held") {
      loop.cancelSleep();
      pass = null;
      mode = "held";
    }
    light.tx = x;
    light.ty = y;
    light.ti = 1;
    light.tk = 1;
    window.clearTimeout(idleTimer);
    // Resting on the stone keeps it lit; resting anywhere else, the torch goes out.
    idleTimer = window.setTimeout(() => {
      if (mode !== "held") return;
      if (releaseAfter === POINTER_IDLE_MS && scene && behind(light, scene.x, scene.y, scene.W) > 0.1) return;
      rest();
      loop.start();
    }, releaseAfter);
    loop.start();
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch" || !loop.running()) return;
    const p = toLayer(e.clientX, e.clientY);
    if (inHero(p.x, p.y)) hold(p.x, p.y, POINTER_IDLE_MS);
    else if (mode === "held") {
      window.clearTimeout(idleTimer);
      rest();
      loop.start();
    }
  }

  function onTouch(e: TouchEvent): void {
    const t = e.touches[0];
    if (e.type === "touchstart") lastTouch = performance.now();
    if (!t || !loop.running()) return;
    const p = toLayer(t.clientX, t.clientY);
    if (inHero(p.x, p.y)) hold(p.x, p.y, TOUCH_HOLD_MS);
  }

  function hit(clientX: number, clientY: number, target: EventTarget | null): void {
    const sc = scene;
    if (!sc || !loop.running() || isInteractiveTarget(target)) return;
    const p = toLayer(clientX, clientY);
    if (rectContains(sc.hit, p.x, p.y)) startFlare(performance.now());
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    hit(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return; // a tap (mouse clicks act on pointerdown)
    hit(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    // Scrolling sends a light past (a phone has no pointer to hold one).
    const now = performance.now();
    if (mode !== "idle" || now - lastScrollPass < 2500 || !loop.running()) return;
    lastScrollPass = now;
    startPass(now);
  }

  // ---- lifecycle ----------------------------------------------------------------------
  // The resting glow is a compositor animation: pause it while the hero is off screen.
  const seen = new IntersectionObserver((entries) => {
    layer.dataset.off = entries.some((en) => en.isIntersecting) ? "0" : "1";
  });
  seen.observe(section);
  const unwatch = watchHeroLayout(section, measure);
  measure();
  const unlisten = reducedMotion
    ? () => undefined
    : listenPassive({ pointermove: onPointerMove, pointerdown: onPointerDown, touchstart: onTouch, touchmove: onTouch, click: onClick, scroll: onScroll });
  // The first pass comes soon, so a visitor sees what is inside.
  if (!reducedMotion) loop.sleepFor(1100, () => startPass(performance.now()));

  return () => {
    disposed = true;
    loop.dispose();
    window.clearTimeout(idleTimer);
    seen.disconnect();
    unwatch();
    unlisten();
    if (debug) delete (window as unknown as { __amber?: AmberDebug }).__amber;
  };
}
