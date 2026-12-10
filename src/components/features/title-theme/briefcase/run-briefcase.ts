/**
 * The briefcase beside the Pulp Fiction logo: the loop, the input and the page's
 * rules (pause off screen and in hidden tabs, the frame-time governor, reduced
 * motion), all from the shared kit.
 *
 * Cost model: every part is painted once; a frame is a little arithmetic and a
 * few transforms and opacities (the lid's rim rising, its top squeezing, the
 * lights fading). The two blended layers (the wash and the light on the
 * letters) are hidden outright while no light is out. It runs only while the
 * lid moves, the seam swells or the pointer comes and goes; a timer wakes it
 * for the next swell. Nothing in the frame loop reads layout.
 */

import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive } from "../kit/input";
import { createPropLoop } from "../kit/loop";
import { propDpr, styleWriter } from "../kit/canvas";
import { between, createRng, randomSeed } from "../kit/rng";
import { rectContains } from "../kit/geometry";

import { CASE, CASE_HEIGHT, measureBriefcaseScene, readLogoMask, type BriefcaseScene } from "./layout";
import { lidAt, lidDuration, nearness, stepJolt, swellAt, type Jolt, type LidPhase } from "./lid";
import { caseFrame, paintBase, paintEdgeLight, paintInside, paintRim, paintSeam, paintSpill, paintTop } from "./paint";
import type { BriefcaseParams } from "./params";

export interface BriefcaseParts {
  layer: HTMLElement;
  section: HTMLElement;
  article: HTMLElement | null;
  spill: HTMLCanvasElement;
  letters: HTMLElement;
  anchor: HTMLElement;
  inside: HTMLCanvasElement;
  top: HTMLCanvasElement;
  rimGroup: HTMLElement;
  rim: HTMLCanvasElement;
  rimLight: HTMLCanvasElement;
  base: HTMLCanvasElement;
  baseLight: HTMLCanvasElement;
  seam: HTMLCanvasElement;
  params: BriefcaseParams;
  reducedMotion: boolean;
  seed?: number;
}

interface BriefcaseDebug {
  frames: number;
  workMs: number;
  phase: LidPhase;
  lid: number;
  glow: number;
  leak: number;
  opens: number;
  scene: () => BriefcaseScene | null;
  /** Shoot scripts: open it now; hold a pose (lid 0..1, light 0..1, seam 0..1). */
  open: () => void;
  pose: (open: number, glow: number, leak?: number) => void;
}

const SWELL_S = 2.6;

export function runBriefcase(parts: BriefcaseParts): () => void {
  const { layer, section, article, params, reducedMotion } = parts;
  const rng = createRng(parts.seed ?? randomSeed());
  let scene: BriefcaseScene | null = null;
  let paintedKey = "";
  let lettersKey = "";
  let spillSize = 0;
  let pageLeft = 0;
  let pageTop = 0;
  let disposed = false;
  let openedAt = -1; // rAF time of the click, or -1
  let pendingOpen = false;
  let swellAt0 = -1;
  let pendingSwell = false;
  let near = 0; // how near the pointer is, 0..1
  let leak = params.leak;
  let open = 0;
  let glow = 0;
  let phase: LidPhase = "shut";
  const jolt: Jolt = { y: 0, v: 0 };
  let lastTouch = -1e9;
  let lastScrollSwell = -1e9;
  let posed = false;

  const debug: BriefcaseDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          phase: "shut",
          lid: 0,
          glow: 0,
          leak: 0,
          opens: 0,
          scene: () => scene,
          open: () => openLid(),
          pose: (o, g, l = 0) => {
            posed = true;
            loop.cancelSleep();
            open = o;
            glow = g;
            leak = l;
            apply();
          },
        }
      : null;
  if (debug) (window as unknown as { __briefcase?: BriefcaseDebug }).__briefcase = debug;

  const wAnchor = styleWriter(parts.anchor, "transform");
  const wRim = styleWriter(parts.rimGroup, "transform");
  const wTop = styleWriter(parts.top, "transform");
  const wInside = styleWriter(parts.inside, "opacity");
  const wRimLight = styleWriter(parts.rimLight, "opacity");
  const wBaseLight = styleWriter(parts.baseLight, "opacity");
  const wSeam = styleWriter(parts.seam, "opacity");
  const wSpill = styleWriter(parts.spill, "opacity");
  const wSpillV = styleWriter(parts.spill, "visibility");
  const wLetters = styleWriter(parts.letters, "opacity");
  const wLettersV = styleWriter(parts.letters, "visibility");
  let frameOffset = "";

  function paint(): void {
    const sc = scene;
    if (!sc) return;
    const dpr = propDpr(loop.level());
    // Which way the logo is from the seam: the light reaches that way.
    let dx = -0.8;
    let dy = -0.6;
    if (sc.logo) {
      const lx = sc.logo.left + sc.logo.width / 2 - sc.gapX;
      const ly = sc.logo.top + sc.logo.height / 2 - sc.gapY;
      const len = Math.hypot(lx, ly) || 1;
      dx = lx / len;
      dy = ly / len;
    }
    const key = `${sc.W}@${dpr}|${dx.toFixed(1)},${dy.toFixed(1)}`;
    if (key === paintedKey) return;
    paintedKey = key;
    const W = sc.W;
    paintInside(parts.inside, W, dpr);
    paintTop(parts.top, W, dpr);
    paintRim(parts.rim, W, dpr);
    paintEdgeLight(parts.rimLight, W, dpr, "rim");
    paintBase(parts.base, W, dpr);
    paintEdgeLight(parts.baseLight, W, dpr, "base");
    paintSeam(parts.seam, W, dpr);
    const f = caseFrame(W);
    frameOffset = `translate(${-f.ox}px, ${-f.oy}px)`;
    for (const c of [parts.inside, parts.rim, parts.rimLight, parts.base, parts.baseLight, parts.seam]) c.style.transform = frameOffset;
    // The top squeezes toward its back edge (the hinge line).
    parts.top.style.transformOrigin = `${f.ox}px ${(f.oy - CASE_HEIGHT * W).toFixed(2)}px`;
    lastTop = "";
    spillSize = Math.round(W * (sc.phone ? 4.4 : 5));
    paintSpill(parts.spill, spillSize, dpr, dx, dy);
  }

  /** The light on the letters: a gold gradient from the seam, cut to the logo's own shape. */
  function placeLetters(): void {
    const sc = scene;
    const el = parts.letters;
    const mask = sc?.logo ? readLogoMask(section) : null;
    if (!sc || !sc.logo || !mask) {
      lettersKey = "";
      el.style.display = "none";
      return;
    }
    const L = sc.logo;
    const key = `${mask.src}|${L.left.toFixed(0)},${L.top.toFixed(0)},${L.width.toFixed(0)},${L.height.toFixed(0)}|${sc.gapX.toFixed(0)},${sc.gapY.toFixed(0)}`;
    if (key === lettersKey) return;
    lettersKey = key;
    const gx = sc.gapX - L.left;
    const gy = sc.gapY - L.top;
    const far = Math.max(Math.hypot(gx, gy), Math.hypot(gx - L.width, gy), Math.hypot(gx, gy - L.height), Math.hypot(gx - L.width, gy - L.height));
    const s = el.style;
    s.display = "block";
    s.transform = `translate(${L.left.toFixed(1)}px, ${L.top.toFixed(1)}px)`;
    s.width = `${L.width.toFixed(1)}px`;
    s.height = `${L.height.toFixed(1)}px`;
    s.background = `radial-gradient(circle ${(far * 1.02).toFixed(0)}px at ${gx.toFixed(0)}px ${gy.toFixed(0)}px, rgba(255, 244, 200, 0.8) 0%, rgba(255, 226, 140, 0.7) 30%, rgba(255, 200, 80, 0.42) 62%, rgba(255, 180, 50, 0.14) 100%)`;
    const url = `url("${mask.src.replace(/"/g, "%22")}")`;
    const size = mask.fit === "contain" || mask.fit === "cover" ? mask.fit : "100% 100%";
    s.setProperty("-webkit-mask-image", url);
    s.setProperty("mask-image", url);
    s.setProperty("-webkit-mask-size", size);
    s.setProperty("mask-size", size);
    s.setProperty("-webkit-mask-position", mask.position);
    s.setProperty("mask-position", mask.position);
  }

  function measure(): void {
    if (disposed) return;
    scene = measureBriefcaseScene(layer, section, params);
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    paint();
    placeLetters();
    const sc = scene;
    parts.spill.style.transform = `translate(${(sc.gapX - spillSize / 2).toFixed(1)}px, ${(sc.gapY - spillSize / 2).toFixed(1)}px)`;
    if (reducedMotion && !posed) {
      // One composed still: the lid up a crack, the light on the letters.
      open = 0.42;
      glow = 0.6;
      leak = 0;
    }
    apply();
  }

  let lastTop = "";

  function apply(): void {
    const sc = scene;
    if (!sc) return;
    const W = sc.W;
    wAnchor(`translate3d(${sc.x.toFixed(1)}px, ${(sc.y + jolt.y).toFixed(2)}px, 0)`);
    const lift = CASE.lift * W * open;
    wRim(`translate(0px, ${(-lift).toFixed(2)}px)`);
    const squeeze = ((CASE.top * W - lift) / (CASE.top * W)).toFixed(4);
    if (squeeze !== lastTop) {
      lastTop = squeeze;
      wTop(`${frameOffset} scaleY(${squeeze})`);
    }
    wInside(Math.min(1, glow * 1.6).toFixed(3));
    wRimLight(glow.toFixed(3));
    wBaseLight(glow.toFixed(3));
    wSeam((leak * (1 - Math.min(1, open * 3))).toFixed(3));
    const out = glow > 0.004;
    wSpillV(out ? "visible" : "hidden");
    wLettersV(out ? "visible" : "hidden");
    if (out) {
      wSpill((glow * 0.72).toFixed(3));
      wLetters(glow.toFixed(3));
    }
    if (debug) {
      debug.phase = phase;
      debug.lid = open;
      debug.glow = glow;
      debug.leak = leak;
    }
  }

  function openLid(): void {
    if (!scene || !loop.running() || openedAt >= 0 || pendingOpen) return;
    posed = false;
    pendingOpen = true; // stamped with the loop's clock on the next frame
    jolt.v -= 26; // the latches go
    if (debug) debug.opens++;
    loop.cancelSleep();
    loop.start();
  }

  function swell(): void {
    if (openedAt >= 0 || pendingOpen || swellAt0 >= 0) return;
    pendingSwell = true;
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
      if (!scene || posed) return false;
      if (pendingOpen) {
        pendingOpen = false;
        openedAt = now;
        swellAt0 = -1;
      }
      if (pendingSwell) {
        pendingSwell = false;
        if (openedAt < 0) swellAt0 = now;
      }
      let busy = false;
      if (openedAt >= 0) {
        const t = (now - openedAt) / 1000;
        const s = lidAt(t, params.hold);
        if (phase === "closing" && s.phase === "shut") jolt.v += 46; // it lands
        open = s.open;
        glow = s.glow;
        phase = s.phase;
        if (t >= lidDuration(params.hold)) {
          openedAt = -1;
          leak = 0.85; // the seam keeps the light a moment
        }
        busy = true;
      }
      // The seam: a base leak, more with the pointer near, a slow swell now and then.
      let swellNow = 0;
      if (swellAt0 >= 0) {
        const t = (now - swellAt0) / 1000;
        swellNow = swellAt(t, SWELL_S, 0.78);
        if (t >= SWELL_S) swellAt0 = -1;
        else busy = true;
      }
      const goal = Math.max(Math.min(1, params.leak + near * 0.6), swellNow);
      leak += (goal - leak) * (1 - Math.exp(-dt / 0.28));
      if (Math.abs(goal - leak) > 0.004) busy = true;
      else leak = goal;
      busy = stepJolt(jolt, dt) || busy;
      apply();
      if (busy) return true;
      loop.sleepFor(between(rng, params.rest * 0.7, params.rest * 1.3) * 1000, () => swell());
      return false;
    },
  });

  // ---- input --------------------------------------------------------------------------
  const toLayer = (clientX: number, clientY: number) => ({ x: clientX + window.scrollX - pageLeft, y: clientY + window.scrollY - pageTop });

  function onPointerMove(e: PointerEvent): void {
    const sc = scene;
    if (e.pointerType === "touch" || !sc || !loop.running() || posed) return;
    const p = toLayer(e.clientX, e.clientY);
    const n = nearness(p.x - sc.x, p.y - (sc.y - CASE_HEIGHT * sc.W * 0.5), sc.W);
    if (Math.abs(n - near) < 0.01) return;
    near = n;
    loop.start();
  }

  function hit(clientX: number, clientY: number, target: EventTarget | null): void {
    const sc = scene;
    if (!sc || isInteractiveTarget(target)) return;
    const p = toLayer(clientX, clientY);
    if (rectContains(sc.hit, p.x, p.y)) openLid();
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    hit(e.clientX, e.clientY, e.target);
  }

  function onTouchStart(): void {
    lastTouch = performance.now();
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return; // a tap (mouse clicks act on pointerdown)
    hit(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    // Scrolling stirs the light in the seam (a phone has no pointer to come near).
    const now = performance.now();
    if (now - lastScrollSwell < 3200 || !loop.running() || posed) return;
    lastScrollSwell = now;
    swell();
    loop.cancelSleep();
    loop.start();
  }

  // ---- lifecycle ----------------------------------------------------------------------
  const unwatch = watchHeroLayout(section, measure);
  measure();
  const unlisten = reducedMotion
    ? () => undefined
    : listenPassive({ pointermove: onPointerMove, pointerdown: onPointerDown, touchstart: onTouchStart, click: onClick, scroll: onScroll });
  // Soon after it arrives the seam swells once, so a visitor sees there is something in there.
  if (!reducedMotion) loop.sleepFor(1200, () => swell());

  return () => {
    disposed = true;
    loop.dispose();
    unwatch();
    unlisten();
    if (debug) delete (window as unknown as { __briefcase?: BriefcaseDebug }).__briefcase;
  };
}
