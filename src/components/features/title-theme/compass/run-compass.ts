/**
 * Jack's compass over the Curse of the Black Pearl hero: the loop, the input
 * and the page's rules (pause off screen and in hidden tabs, the frame-time
 * governor, reduced motion).
 *
 * Cost model: every part is painted once into a small canvas; a frame is the
 * needle's spring (a few lines of arithmetic) and one CSS transform for the
 * needle and its shadow (plus the lid's, while it swings). The loop stops as
 * soon as everything has settled, and a timer wakes it for the next
 * wandering. Nothing in the frame loop reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, nothing calls preventDefault, and a click on
 * a control stays the control's.
 */

import { cssMatrix, lidAffine, lidEdgeAffines, lidFace, needleAffine, pivotScreen } from "./geometry";
import { measureCompassScene, type CompassScene } from "./layout";
import { awayFromNorth, createNeedle, createRng, kick, nextHeading, planeAngle, restMs, setGoal, stepNeedle, wrap, type Needle, type NeedleTraits } from "./needle";
import { paintBase } from "./paint-box";
import {
  needleShadowOffset,
  paintDome,
  paintGlint,
  paintLidEdge,
  paintLidFace,
  paintNeedle,
  paintNeedleShadow,
  paintShade,
  type FlatSprite,
} from "./paint-parts";
import type { CompassParams } from "./params";
import { lidAngle, reopensAt, type Lid } from "./lid";

export interface CompassParts {
  layer: HTMLElement;
  section: HTMLElement;
  article: HTMLElement | null;
  anchor: HTMLElement;
  base: HTMLCanvasElement;
  needleShadow: HTMLCanvasElement;
  needle: HTMLCanvasElement;
  dome: HTMLCanvasElement;
  glint: HTMLCanvasElement;
  shade: HTMLCanvasElement;
  lidEdgeFront: HTMLCanvasElement;
  lidEdgeSide: HTMLCanvasElement;
  lidInside: HTMLCanvasElement;
  lidOutside: HTMLCanvasElement;
  params: CompassParams;
  reducedMotion: boolean;
  seed?: number;
}

interface CompassDebug {
  frames: number;
  workMs: number;
  mode: string;
  angle: number;
  goal: number;
  still: boolean;
  lid: string;
  glints: number;
  scene: () => CompassScene | null;
  /** Shoot scripts: close the lid now; point at a layer point. */
  close: () => void;
  aimAt: (x: number, y: number) => void;
}

const CONTROL = "a, button, [role='button'], [data-title-cta]";
const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
const FRAME_MS = 1000 / 60;
const CHEAP_FRAME_MS = 1000 / 30;
/** How long the needle keeps pointing at the last touch before it wanders again. */
const TOUCH_HOLD_MS = 7000;
const POINTER_LEAVE_MS = 1400;
const GLINT_MS = 720;

type Mode = "wander" | "pointer" | "control";

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function runCompass(parts: CompassParts): () => void {
  const { layer, section, article, anchor, params, reducedMotion } = parts;
  const rng = createRng(parts.seed ?? (Math.random() * 2 ** 32) >>> 0);
  const traits: NeedleTraits = { zeta: params.damping, period: 1.05 / params.swing };

  let scene: CompassScene | null = null;
  let needle: Needle = createNeedle(awayFromNorth(Math.PI * (0.55 + rng() * 0.5)));
  const lid: Lid = { phase: "open", t0: 0, phi: 0 };
  let needleSprite: FlatSprite | null = null;
  let shadowSprite: FlatSprite | null = null;
  let glintSize = { w: 0, h: 0 };
  let paintedKey = "";
  let pageLeft = 0;
  let pageTop = 0;
  let level = quality(article);
  let visible = true;
  let disposed = false;
  let frame = 0;
  let wake = 0;
  let last = 0;
  let mode: Mode = "wander";
  let pointer: { x: number; y: number } | null = null; // client coords
  let control: { x: number; y: number; el: Element } | null = null; // page coords of its centre
  let lastTouch = -1e9;
  let leaveTimer = 0;
  let lastScrollY = window.scrollY;
  let heelX = 0;
  let heelV = 0;
  let glintAt = -1;
  let glintDone = true;
  let lastClose = -1e9;

  const debug: CompassDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "wander",
          angle: 0,
          goal: 0,
          still: true,
          lid: "open",
          glints: 0,
          scene: () => scene,
          close: () => closeLid(performance.now()),
          aimAt: (x: number, y: number) => {
            const a = angleToLayerPoint(x, y);
            if (a !== null) setGoal(needle, a, 0.3);
            start();
          },
        }
      : null;
  if (debug) (window as unknown as { __compass?: CompassDebug }).__compass = debug;

  const g = () => scene?.geometry ?? null;

  function paint(): void {
    const sc = scene;
    if (!sc) return;
    const geo = sc.geometry;
    const dpr = level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const key = `${geo.W}@${dpr}`;
    if (key === paintedKey) return;
    paintedKey = key;
    const base = paintBase(parts.base, geo, dpr, params.wear, 11);
    if (base) parts.base.style.transform = `translate(${base.left.toFixed(2)}px, ${base.top.toFixed(2)}px)`;
    needleSprite = paintNeedle(parts.needle, geo, dpr);
    shadowSprite = paintNeedleShadow(parts.needleShadow, geo, dpr);
    const dome = paintDome(parts.dome, geo, dpr);
    if (dome) parts.dome.style.transform = `translate(${dome.left.toFixed(2)}px, ${dome.top.toFixed(2)}px)`;
    const shade = paintShade(parts.shade, geo, dpr);
    if (shade) parts.shade.style.transform = `translate(${shade.left.toFixed(2)}px, ${shade.top.toFixed(2)}px)`;
    glintSize = paintGlint(parts.glint, geo, dpr) ?? { w: 0, h: 0 };
    paintLidFace(parts.lidInside, geo, dpr, "inside", params.wear);
    paintLidFace(parts.lidOutside, geo, dpr, "outside", params.wear);
    paintLidEdge(parts.lidEdgeFront, geo, dpr, geo.W);
    paintLidEdge(parts.lidEdgeSide, geo, dpr, geo.D);
    lastLid = "";
    lastNeedle = "";
    for (const c of [parts.base, parts.needle, parts.needleShadow, parts.dome]) c.style.visibility = "visible";
  }

  function measure(): void {
    if (disposed) return;
    scene = measureCompassScene(layer, section, params);
    const rect = layer.getBoundingClientRect();
    pageLeft = rect.left + window.scrollX;
    pageTop = rect.top + window.scrollY;
    if (lid.phi === 0 && lid.phase === "open") lid.phi = scene.geometry.lidOpen;
    paint();
    if (reducedMotion || level >= 3) compose();
    apply(performance.now());
  }

  /** Reduced motion / governor 3: one composed frame. The needle finds the ship, lid open. */
  function compose(): void {
    const sc = scene;
    if (!sc) return;
    const a = sc.want ? angleToLayerPoint(sc.want.x, sc.want.y) : null;
    needle = createNeedle(awayFromNorth(a ?? -0.35));
    lid.phase = "open";
    lid.phi = sc.geometry.lidOpen;
  }

  /** Plane angle from the pivot to a point in layer space. */
  function angleToLayerPoint(x: number, y: number): number | null {
    const sc = scene;
    if (!sc) return null;
    const p = pivotScreen(sc.geometry);
    const dx = x - (sc.x + p.x + heelX);
    const dy = y - (sc.y + p.y + heelX * 0.25);
    if (Math.hypot(dx, dy) < 4) return null;
    return planeAngle(dx, dy, Math.cos(sc.geometry.tilt));
  }

  const angleToClient = (cx: number, cy: number) => angleToLayerPoint(cx + window.scrollX - pageLeft, cy + window.scrollY - pageTop);
  const angleToPage = (px: number, py: number) => angleToLayerPoint(px - pageLeft, py - pageTop);

  let lastNeedle = "";
  let lastLid = "";
  let lastAnchor = "";
  let lastGlint = "";
  let lastShade = "";

  function apply(now: number): void {
    const sc = scene;
    if (!sc || !needleSprite || !shadowSprite) return;
    const geo = sc.geometry;
    const anchorT = `translate3d(${(sc.x + heelX).toFixed(2)}px, ${(sc.y + heelX * 0.25).toFixed(2)}px, 0) rotate(${(heelX * 0.0045).toFixed(4)}rad)`;
    if (anchorT !== lastAnchor) anchor.style.transform = lastAnchor = anchorT;
    const nk = needle.a.toFixed(4);
    if (nk !== lastNeedle) {
      lastNeedle = nk;
      parts.needle.style.transform = cssMatrix(needleAffine(geo, needle.a, needleSprite.px, needleSprite.py));
      parts.needleShadow.style.transform = cssMatrix(needleAffine(geo, needle.a, shadowSprite.px, shadowSprite.py, needleShadowOffset(geo)));
    }
    const lk = lid.phi.toFixed(4);
    if (lk !== lastLid) {
      lastLid = lk;
      const face = lidFace(geo, lid.phi);
      const shown = face === "outside" ? parts.lidOutside : parts.lidInside;
      const hidden = face === "outside" ? parts.lidInside : parts.lidOutside;
      shown.style.transform = cssMatrix(lidAffine(geo, lid.phi, face));
      shown.style.visibility = "visible";
      hidden.style.visibility = "hidden";
      const e = lidEdgeAffines(geo, lid.phi);
      parts.lidEdgeFront.style.transform = cssMatrix(e.front);
      parts.lidEdgeFront.style.visibility = e.frontVisible ? "visible" : "hidden";
      parts.lidEdgeSide.style.transform = cssMatrix(e.side);
      parts.lidEdgeSide.style.visibility = e.sideVisible ? "visible" : "hidden";
      const shut = 1 - lid.phi / geo.lidOpen;
      const op = Math.min(1, Math.max(0, (shut - 0.05) / 0.6)).toFixed(3);
      if (op !== lastShade) parts.shade.style.opacity = lastShade = op;
    }
    // The glint: a streak across the glass, once.
    let gk = "0";
    if (glintAt >= 0 && glintSize.w > 0) {
      const t = (now - glintAt) / GLINT_MS;
      if (t >= 1) glintAt = -1;
      else {
        const p = pivotScreen(geo);
        const r = geo.dialR;
        const x = p.x - r * 0.55 + t * r * 1.0 - glintSize.w / 2;
        const y = p.y - r * 0.5 + t * r * 0.55 * Math.cos(geo.tilt) - glintSize.h / 2;
        const o = Math.sin(Math.PI * t) ** 1.5;
        gk = `${o.toFixed(3)}|translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
    }
    if (gk !== lastGlint) {
      lastGlint = gk;
      const [o, tr] = gk.split("|");
      parts.glint.style.opacity = o;
      if (tr) parts.glint.style.transform = tr;
    }
    if (debug) {
      debug.mode = mode;
      debug.angle = needle.a;
      debug.goal = needle.goal;
      debug.still = needle.still;
      debug.lid = lid.phase;
    }
  }

  // ---- the lid ------------------------------------------------------------------------
  function closeLid(now: number): void {
    if (lid.phase !== "open" || now - lastClose < 1200) return;
    lastClose = now;
    lid.phase = "closing";
    lid.t0 = now;
    start();
  }

  function stepLid(now: number): void {
    const geo = g();
    if (!geo) return;
    const before = lid.phase;
    lidAngle(lid, now, geo.lidOpen);
    if (before === "closing" && lid.phase === "shut") heelV += 9; // the lid lands: the box gives a little
    if (before === "shut" && lid.phase === "opening") {
      // It opens with the needle already swinging.
      kick(needle, (rng() < 0.5 ? -1 : 1) * (3.2 + rng() * 1.6));
      if (mode === "wander") aimWander(true);
    }
  }

  // ---- wandering ----------------------------------------------------------------------
  function wantAngle(): number | null {
    return scene?.want ? angleToLayerPoint(scene.want.x, scene.want.y) : null;
  }

  function aimWander(toWant = false): void {
    const want = wantAngle();
    const next = toWant && want !== null ? awayFromNorth(want) : nextHeading(needle.a, rng, want);
    setGoal(needle, next, 0.3);
  }

  function retarget(): void {
    if (mode === "control" && control) {
      const a = angleToPage(control.x, control.y);
      if (a !== null) setGoal(needle, a, 0.3);
    } else if (mode === "pointer" && pointer) {
      const a = angleToClient(pointer.x, pointer.y);
      if (a !== null) setGoal(needle, a, Math.abs(wrap(a - needle.goal)) > 0.8 ? 0.3 : 0.2);
    }
  }

  // ---- the loop -----------------------------------------------------------------------
  function running(): boolean {
    return !disposed && visible && !document.hidden && level < 3 && !reducedMotion;
  }

  function start(): void {
    if (frame || !running()) return;
    window.clearTimeout(wake);
    wake = 0;
    last = 0;
    frame = window.requestAnimationFrame(tick);
  }

  function stop(): void {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
  }

  function sleepUntil(ms: number, then: () => void): void {
    window.clearTimeout(wake);
    wake = window.setTimeout(() => {
      wake = 0;
      if (disposed) return;
      then(); // the state moves on even while paused; the loop picks it up on resume
      start();
    }, Math.max(30, ms));
  }

  function tick(now: number): void {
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
    stepLid(now);
    if (lid.phase !== "shut") stepNeedle(needle, dt, traits);
    // The heel: a soft spring back to level.
    if (heelX !== 0 || heelV !== 0) {
      const w = (Math.PI * 2) / 1.3;
      heelV += (-w * w * heelX - 2 * 0.34 * w * heelV) * dt;
      heelX = Math.max(-8, Math.min(8, heelX + heelV * dt));
      if (Math.abs(heelX) < 0.05 && Math.abs(heelV) < 0.3) heelX = heelV = 0;
    }
    // Steadied on a control: the glass catches the light once.
    if (mode === "control" && !glintDone && Math.abs(wrap(needle.a - needle.goal)) < 0.06 && Math.abs(needle.v) < 0.5) {
      glintDone = true;
      glintAt = now;
      if (debug) debug.glints++;
    }
    apply(now);
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
    }
    const lidMoving = lid.phase === "closing" || lid.phase === "opening";
    const busy = !needle.still || lidMoving || heelX !== 0 || glintAt >= 0 || (mode === "control" && !glintDone);
    if (busy) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    if (lid.phase === "shut") {
      sleepUntil((reopensAt(lid) ?? now) - now, () => undefined);
      return;
    }
    if (mode === "wander") sleepUntil(restMs(rng), () => aimWander());
  }

  // ---- input --------------------------------------------------------------------------
  function inHero(clientX: number, clientY: number): boolean {
    const sc = scene;
    if (!sc) return false;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    // The hero and the action row just under it (Trailer, Watchlist...).
    return x >= 0 && x <= sc.width && y >= 0 && y <= sc.height + 150;
  }

  function follow(clientX: number, clientY: number): void {
    if (mode === "control") return;
    window.clearTimeout(leaveTimer);
    leaveTimer = 0;
    if (mode === "wander") window.clearTimeout(wake);
    mode = "pointer";
    needle.steady = 0;
    pointer = { x: clientX, y: clientY };
    retarget();
    start();
  }

  function leave(after: number): void {
    window.clearTimeout(leaveTimer);
    leaveTimer = window.setTimeout(() => {
      leaveTimer = 0;
      if (mode !== "pointer") return;
      mode = "wander";
      pointer = null;
      needle.steady = 0;
      aimWander();
      start();
    }, after);
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    if (inHero(e.clientX, e.clientY)) follow(e.clientX, e.clientY);
    else if (mode === "pointer" && !leaveTimer) leave(POINTER_LEAVE_MS);
  }

  function controlAt(target: EventTarget | null): Element | null {
    if (!(target instanceof Element)) return null;
    const el = target.closest(CONTROL);
    if (!el || layer.contains(el) || el.closest("nav, header, [aria-hidden='true']")) return null;
    if (!(article ?? section).contains(el)) return null;
    return el;
  }

  function steadyOn(el: Element): void {
    const r = el.getBoundingClientRect(); // once per enter, not per frame
    if (r.width < 4 || r.height < 4 || !inHero(r.left + r.width / 2, r.top + r.height / 2)) return;
    window.clearTimeout(leaveTimer);
    leaveTimer = 0;
    if (control?.el !== el) glintDone = false;
    control = { x: r.left + r.width / 2 + window.scrollX, y: r.top + r.height / 2 + window.scrollY, el };
    mode = "control";
    needle.steady = 1;
    retarget();
    start();
  }

  function onPointerOver(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    const el = controlAt(e.target);
    if (el) steadyOn(el);
  }

  function onPointerOut(e: PointerEvent): void {
    if (e.pointerType === "touch" || mode !== "control" || !control) return;
    const to = e.relatedTarget instanceof Element ? controlAt(e.relatedTarget) : null;
    if (to === control.el) return;
    control = null;
    mode = "pointer";
    needle.steady = 0;
    if (to) steadyOn(to);
    else if (inHero(e.clientX, e.clientY)) follow(e.clientX, e.clientY);
    else {
      mode = "pointer";
      leave(POINTER_LEAVE_MS);
    }
  }

  function onTouch(e: TouchEvent): void {
    const t = e.touches[0];
    if (!t || !inHero(t.clientX, t.clientY)) return;
    if (e.type === "touchstart") lastTouch = performance.now();
    const el = e.type === "touchstart" ? controlAt(e.target) : null;
    if (el) {
      steadyOn(el);
    } else {
      control = null;
      if (mode === "control") mode = "pointer";
      follow(t.clientX, t.clientY);
    }
    leave(TOUCH_HOLD_MS);
  }

  function hitCompass(clientX: number, clientY: number, target: EventTarget | null): void {
    const sc = scene;
    if (!sc || !running()) return;
    if (target instanceof Element && target.closest(INTERACTIVE)) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    const h = sc.hit;
    if (x < h.left + heelX || x > h.left + h.width + heelX || y < h.top || y > h.top + h.height) return;
    closeLid(performance.now());
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    hitCompass(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    if (performance.now() - lastTouch > 700) return; // a tap
    hitCompass(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    const y = window.scrollY;
    const d = y - lastScrollY;
    lastScrollY = y;
    if (!running() || !scene || d === 0) return;
    const c = Math.max(-120, Math.min(120, d));
    heelV += c * 0.26;
    if (lid.phase !== "shut") kick(needle, -c * 0.028);
    if (mode !== "wander") retarget();
    start();
  }

  // ---- lifecycle ----------------------------------------------------------------------
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) start();
    else stop();
  });
  io.observe(section);

  const ro = new ResizeObserver(() => measure());
  ro.observe(section);

  const governor = new MutationObserver(() => {
    const next = quality(article);
    if (next === level) return;
    level = next;
    paint();
    if (level >= 3) {
      stop();
      return;
    }
    start();
  });
  if (article) governor.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  governor.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });

  function onVisibility(): void {
    if (document.hidden) stop();
    else start();
  }

  const remeasure = [700, 2000, 4500].map((ms) => window.setTimeout(measure, ms));
  const imgs = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]"));
  imgs.forEach((img) => img.addEventListener("load", measure));

  measure();
  if (!reducedMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerover", onPointerOver, { passive: true });
    window.addEventListener("pointerout", onPointerOut, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    // First thing: after a beat it goes looking, and finds the ship.
    sleepUntil(900, () => aimWander(true));
  }

  return () => {
    disposed = true;
    stop();
    window.clearTimeout(wake);
    window.clearTimeout(leaveTimer);
    remeasure.forEach((t) => window.clearTimeout(t));
    io.disconnect();
    ro.disconnect();
    governor.disconnect();
    imgs.forEach((img) => img.removeEventListener("load", measure));
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerover", onPointerOver);
    window.removeEventListener("pointerout", onPointerOut);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("click", onClick);
    window.removeEventListener("touchstart", onTouch);
    window.removeEventListener("touchmove", onTouch);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    if (debug) delete (window as unknown as { __compass?: CompassDebug }).__compass;
  };
}
