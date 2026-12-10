"use client";

import { useEffect, useRef, useState } from "react";
import {
  createBlackHoleRenderer,
  DEFAULT_PARAMS,
  SHADOW_RADIUS_RS,
  type BlackHoleRenderer,
} from "./renderer";
import { restingRig, rigSpeed, stepRig, targetPose, type CameraPose, type RigInput } from "./camera-rig";
import { attachRigInputs, type RigInputs } from "./rig-inputs";
import { placeHole, type Placement } from "./placement";
import { parseBlackHoleParams, type SkinParams } from "../skin-params";
import styles from "../title-skin.module.css";

/** Frame cap at rest: the disk turns slowly, 30 fps is plenty and halves GPU time. */
const FPS = 30;
/** While the camera is moving under the visitor's hand (not the scroll lift): full frame rate. */
const FPS_MOVING = 60;
/** Governor level 2: fewer frames, one ray a pixel, lower resolution. */
const FPS_CHEAP = 24;
/** Camera speed (deg/s) above which it counts as moving. */
const MOVING_SPEED = 3;
/** Render resolution relative to CSS px (DPR folded in, then capped). */
const MIN_SCALE = 0.75;
const MAX_SCALE = 0.9;
const CHEAP_SCALE = 0.55;
const DPR_FACTOR = 0.75;
/** Shadow radius as a share of the hole box (the CSS art's horizon is 0.16). */
const SHADOW_SHARE = 0.13;
/** Phones: a smaller hole, up in the picture beside Cooper. */
const PHONE_SHADOW_SHARE = 0.115;
const PHONE_STAR_DENSITY = 0.62;
/** The sky's slow turn behind the hole, radians a second (0.4°/s). */
const SKY_TURN = (0.4 * Math.PI) / 180;
/** Desktop navbar over the hero (DESIGN.md: h-16). */
const NAV_HEIGHT = 64;
/** The time a still frame shows (reduced motion). */
const STILL_TIME = 7;
/** Page scroll over which the camera lifts away and the art fades (the hole leaves the screen by ~400px). */
const SCROLL_RANGE = 420;
const SCROLL_FADE = 0.85;

type Rgb = readonly [number, number, number];
const FALLBACK_BRAND: Rgb = [242, 190, 110];

type Band = readonly [number, number, number, number];
const NO_BAND: Band = [0, 0, 0, 0];

/** The title logo's element in this hero. */
function findLogo(canvas: HTMLCanvasElement): Element | null {
  const hero = canvas.closest("section") ?? canvas.closest("[data-hero-root]") ?? canvas.parentElement?.parentElement;
  return hero?.querySelector('[data-testid="hero-logo"] img, [data-testid="hero-logo"]') ?? null;
}

/**
 * The title's box plus 20px, in canvas device px (y up): stars and disk are
 * held to 60% there, so the logo stays the brightest thing on its line.
 */
function measureBand(canvas: HTMLCanvasElement): Band {
  const logo = findLogo(canvas);
  if (!logo) return NO_BAND;
  const lr = logo.getBoundingClientRect();
  const cr = canvas.getBoundingClientRect();
  if (!lr.width || !lr.height || !cr.width || !cr.height) return NO_BAND;
  const sx = canvas.width / cr.width;
  const sy = canvas.height / cr.height;
  return [
    (lr.left + lr.width / 2 - cr.left) * sx,
    (cr.bottom - (lr.top + lr.height / 2)) * sy,
    (lr.width / 2 + 20) * sx,
    (lr.height / 2 + 20) * sy,
  ];
}

function readBrand(el: Element): Rgb {
  const raw = getComputedStyle(el).getPropertyValue("--brand-rgb").trim();
  const parts = raw.split(/[\s,/]+/).map(Number);
  if (parts.length >= 3 && parts.slice(0, 3).every((n) => Number.isFinite(n))) {
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
  }
  return FALLBACK_BRAND;
}

/** The frame-time governor's level (fx-governor.tsx), 0 when it has not stepped in. */
function readQuality(article: Element | null): number {
  const n = Number(article?.getAttribute("data-fx-quality") ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/**
 * The real-time ray-traced black hole, and the visitor's camera on it: the
 * mouse orbits it, a held press falls in, a finger drag or the phone's tilt
 * turns it, and scrolling lifts the camera away (see camera-rig.ts). Renders
 * nothing visible until its first frame is on the canvas; until then (and
 * whenever WebGL is missing or the context is lost) the server-rendered CSS
 * art underneath shows instead. Loaded with next/dynamic (ssr: false).
 */
export default function BlackHoleCanvas({ params }: { params?: SkinParams }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  // Primitives, so the effect only re-runs when an authored value changes.
  const { tilt, diskInner, diskOuter, orbit, stars } = parseBlackHoleParams(params);

  useEffect(() => {
    const canvas = ref.current;
    const box = canvas?.parentElement;
    if (!canvas || !box) return;

    const hole = { ...DEFAULT_PARAMS, elevationDeg: tilt, rIn: diskInner, rOut: diskOuter, stars };
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const article = canvas.closest("[data-title-theme]");
    const hero = canvas.closest("section") ?? canvas.closest("[data-hero-root]") ?? box;
    const rest: CameraPose = {
      elevationDeg: hole.elevationDeg,
      azimuthDeg: 0,
      rollDeg: hole.rollDeg,
      zoom: 1,
      timeRate: 1,
    };
    const rig = restingRig(rest);
    let inputs: RigInputs | null = null;
    let quality = readQuality(article);
    let renderer: BlackHoleRenderer | null = null;
    let raf = 0;
    let disposed = false;
    let onScreen = true;
    let time = 0;
    let last = 0;
    let lastDraw = 0;
    let frames = 0;
    let shown = false;
    let brand = readBrand(canvas);
    let band: Band = NO_BAND;
    let stillTimer = 0;
    let size = { w: 0, h: 0, rsPerPx: 0 };
    let center: [number, number] = [0, 0];
    /** Where measure() wants the hole; center/size ease toward it (a late logo never jumps it). */
    let goal = { x: 0, y: 0, rsPerPx: 0 };
    let sky = { xFull: 0, xZero: 1, rFull: 0, rZero: 0 };
    let phone = false;
    let skyTime = 0;
    /** How far the canvas is lifted (phones: up to the hero's top). */
    let lift = 0;
    /** The hole relative to the canvas's top-left, CSS px (for the pointer). */
    let holeOffset = { x: 0, y: 0 };

    const still = () => reduceMotion.matches || quality >= 3;
    const scrollProgress = () => Math.min(1, Math.max(0, window.scrollY / SCROLL_RANGE));

    /** Puts the hole clear of the title (placement.ts) and fits the canvas round it. */
    const measure = () => {
      phone = window.innerWidth < 768;
      const heroRect = hero.getBoundingClientRect();
      // Phones: the canvas covers the whole hero (the hole replaces the still there).
      const wantH = phone ? `${Math.round(heroRect.height)}px` : "";
      if (canvas.style.height !== wantH) canvas.style.height = wantH;
      // Phones: lift the canvas to the hero's top, so the hole can sit up in the picture.
      const naturalTop = canvas.getBoundingClientRect().top + lift;
      const nextLift = phone ? Math.max(0, naturalTop - heroRect.top) : 0;
      if (nextLift !== lift) {
        lift = nextLift;
        canvas.style.top = lift ? `calc(50% - ${lift}px)` : "";
      }
      const cr = canvas.getBoundingClientRect();
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (!cw || !ch || !cr.width) return;
      const cap = quality >= 2 ? CHEAP_SCALE : MAX_SCALE;
      const scale = Math.min(cap, Math.max(Math.min(cap, MIN_SCALE), (window.devicePixelRatio || 1) * DPR_FACTOR));
      const w = Math.max(1, Math.round(cw * scale));
      const h = Math.max(1, Math.round(ch * scale));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      const logo = findLogo(canvas)?.getBoundingClientRect() ?? null;
      const boxRect = box.getBoundingClientRect();
      const at: Placement = placeHole({
        phone,
        viewportWidth: window.innerWidth,
        hero: heroRect,
        logo,
        box: boxRect,
        navHeight: phone ? 0 : NAV_HEIGHT,
        defaultRadius: (phone ? PHONE_SHADOW_SHARE : SHADOW_SHARE) * box.clientWidth,
      });
      const sx = w / cr.width;
      const sy = h / cr.height;
      goal = { x: (at.x - cr.left) * sx, y: (cr.bottom - at.y) * sy, rsPerPx: SHADOW_RADIUS_RS / (at.radius * sx) };
      const resized = w !== size.w || h !== size.h;
      if (resized || !size.rsPerPx || still()) center = [goal.x, goal.y];
      holeOffset = { x: at.x - cr.left, y: at.y - cr.top };
      const big = w * 8;
      sky = {
        xFull: Number.isFinite(at.skyXFull) ? (at.skyXFull - cr.left) * sx : big,
        xZero: Number.isFinite(at.skyXZero) ? (at.skyXZero - cr.left) * sx : big + 1,
        rFull: at.skyRFull * sx,
        rZero: at.skyRZero * sx,
      };
      size = { w, h, rsPerPx: resized || !size.rsPerPx || still() ? goal.rsPerPx : size.rsPerPx };
      band = measureBand(canvas);
    };

    const fail = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      renderer?.dispose();
      renderer = null;
      if (!disposed) setReady(false);
    };

    const draw = () => {
      if (!renderer || !size.w) return false;
      if (band[3] === 0) band = measureBand(canvas); // logo not laid out yet
      try {
        if (!renderer.ready()) return false;
      } catch {
        fail(); // shader failed to compile: keep the CSS art
        return false;
      }
      const pose = rig.pose;
      renderer.draw({
        time,
        width: size.w,
        height: size.h,
        rsPerPx: size.rsPerPx / pose.zoom,
        brand,
        band,
        camera: pose,
        samples: quality >= 2 ? 1 : 2,
        fade: still() ? 1 : 1 - SCROLL_FADE * scrollProgress(),
        center,
        sky,
        skyAngle: skyTime * SKY_TURN,
        starDensity: phone ? PHONE_STAR_DENSITY : 1,
      });
      if (!shown) {
        shown = true;
        setReady(true);
      }
      return true;
    };

    const running = () => onScreen && document.visibilityState === "visible" && !still();

    const target = () => {
      const input: RigInput = {
        tilt: hole.elevationDeg,
        roll: hole.rollDeg,
        orbit,
        pointer: inputs?.pointer ?? null,
        extraAzimuth: inputs?.extraAzimuth ?? 0,
        extraElevation: inputs?.extraElevation ?? 0,
        scroll: scrollProgress(),
        falling: inputs?.falling ?? false,
      };
      return targetPose(input);
    };

    const tick = (now: number) => {
      raf = 0;
      if (!renderer) return;
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      inputs?.update(dt);
      // Ease the placement toward measure()'s goal (layout settling after load).
      const ease = 1 - Math.exp(-dt * 4);
      center = [center[0] + (goal.x - center[0]) * ease, center[1] + (goal.y - center[1]) * ease];
      size.rsPerPx += (goal.rsPerPx - size.rsPerPx) * ease;
      stepRig(rig, target(), dt);
      time += dt * rig.pose.timeRate;
      skyTime += dt * rig.pose.timeRate;
      // Full frame rate only for motion under the visitor's hand; the scroll
      // lift stays at 30 fps so scrolling keeps the frames it needs.
      const handOn = !!inputs && (inputs.pointer !== null || inputs.falling || Math.abs(inputs.extraAzimuth) > 0.5);
      const fps = quality >= 2 ? FPS_CHEAP : handOn && rigSpeed(rig) > MOVING_SPEED ? FPS_MOVING : FPS;
      if (now - lastDraw >= 1000 / fps - 2 || !shown) {
        lastDraw = now;
        // Theme (light/dark, accent) can change under us; re-read now and then.
        // The logo can load (and change size) after us, too.
        if (++frames % 90 === 0) {
          brand = readBrand(canvas);
          measure();
        }
        draw();
      }
      if (running() || !shown) raf = requestAnimationFrame(tick);
    };

    const kick = () => {
      if (!renderer || raf) return;
      last = 0;
      if (still()) {
        // A composed still at the authored camera: no motion, no interaction.
        time = STILL_TIME;
        skyTime = 0;
        Object.assign(rig, restingRig(rest));
        window.clearTimeout(stillTimer);
        // One more still once the logo has surely loaded, for the letter scrim.
        stillTimer = window.setTimeout(() => {
          band = measureBand(canvas);
          if (renderer && !raf) draw();
        }, 2000);
        raf = requestAnimationFrame(function stillFrame() {
          raf = 0;
          if (!draw() && renderer) raf = requestAnimationFrame(stillFrame); // shaders still linking
        });
        return;
      }
      if (running()) raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (disposed) return;
      try {
        renderer = createBlackHoleRenderer(canvas, hole);
      } catch {
        renderer = null; // no WebGL2: the CSS art stays
        return;
      }
      measure();
      kick();
    };

    const onLost = (e: Event) => {
      e.preventDefault(); // allow a restore
      cancelAnimationFrame(raf);
      raf = 0;
      renderer = null;
      shown = false;
      setReady(false);
    };
    const onRestored = () => start();
    const onVisibility = () => kick();
    const restart = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      kick();
    };

    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    document.addEventListener("visibilitychange", onVisibility);
    reduceMotion.addEventListener("change", restart);

    // The visitor's hands on the camera (never under reduced motion).
    if (!reduceMotion.matches) {
      inputs = attachRigInputs({
        hero,
        orbit,
        holeCenter: () => {
          const r = canvas.getBoundingClientRect();
          return { x: r.left + holeOffset.x, y: r.top + holeOffset.y };
        },
      });
    }

    // The frame-time governor: level 2 = cheap mode, level 3 = a still frame.
    const qo = new MutationObserver(() => {
      const next = readQuality(article);
      if (next === quality) return;
      quality = next;
      measure();
      restart();
    });
    if (article) qo.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });

    const io = new IntersectionObserver((entries) => {
      onScreen = entries.some((e) => e.isIntersecting);
      kick();
    });
    io.observe(canvas);
    const ro = new ResizeObserver(() => {
      measure();
      if (!running() && !raf && renderer) {
        // Paused or still: redraw once at the new size.
        raf = requestAnimationFrame(() => {
          raf = 0;
          draw();
        });
      }
    });
    ro.observe(canvas);

    // Building the tables + compiling is ~30ms of main thread: wait for idle.
    const idle =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(start, { timeout: 1500 })
        : window.setTimeout(start, 200);

    return () => {
      disposed = true;
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      cancelAnimationFrame(raf);
      window.clearTimeout(stillTimer);
      inputs?.dispose();
      qo.disconnect();
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      document.removeEventListener("visibilitychange", onVisibility);
      reduceMotion.removeEventListener("change", restart);
      renderer?.dispose();
      renderer = null;
      canvas.style.top = "";
      canvas.style.height = "";
    };
  }, [tilt, diskInner, diskOuter, orbit, stars]);

  return <canvas ref={ref} className={styles.glCanvas} data-ready={ready ? "true" : undefined} aria-hidden="true" />;
}
