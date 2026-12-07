"use client";

import { useEffect, useRef, useState } from "react";
import {
  createBlackHoleRenderer,
  DEFAULT_PARAMS,
  SHADOW_RADIUS_RS,
  type BlackHoleRenderer,
} from "./renderer";
import { parseBlackHoleParams, type SkinParams } from "../skin-params";
import styles from "../title-skin.module.css";

/** Frame cap: the disk turns slowly, 30 fps is plenty and halves GPU time. */
const FPS = 30;
/** Render resolution relative to CSS px (DPR folded in, then capped). */
const MIN_SCALE = 0.6;
const MAX_SCALE = 0.9;
const DPR_FACTOR = 0.6;
/** Shadow radius as a share of the hole box (the CSS art's horizon is 0.16). */
const SHADOW_SHARE = 0.13;
/** The time a still frame shows (reduced motion). */
const STILL_TIME = 7;

type Rgb = readonly [number, number, number];
const FALLBACK_BRAND: Rgb = [242, 190, 110];

type Band = readonly [number, number, number, number];
const NO_BAND: Band = [0, 0, 0, 0];

/**
 * Where the title's letters sit, in canvas device px (y up): the hero logo's
 * box, narrowed vertically to the letter band. The disk is dimmed there.
 */
function measureBand(canvas: HTMLCanvasElement): Band {
  const hero = canvas.closest("[data-hero-root]") ?? canvas.parentElement?.parentElement;
  const logo = hero?.querySelector('[data-testid="hero-logo"] img, [data-testid="hero-logo"]');
  if (!logo) return NO_BAND;
  const lr = logo.getBoundingClientRect();
  const cr = canvas.getBoundingClientRect();
  if (!lr.width || !lr.height || !cr.width || !cr.height) return NO_BAND;
  const sx = canvas.width / cr.width;
  const sy = canvas.height / cr.height;
  const halfH = Math.min(42, Math.max(12, lr.height * 0.3));
  return [
    (lr.left + lr.width / 2 - cr.left) * sx,
    (cr.bottom - (lr.top + lr.height / 2)) * sy,
    (lr.width / 2) * 1.04 * sx,
    halfH * sy,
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

/**
 * The real-time ray-traced black hole. Renders nothing visible until its
 * first frame is on the canvas; until then (and whenever WebGL is missing or
 * the context is lost) the server-rendered CSS art underneath shows instead.
 * Loaded with next/dynamic (ssr: false), so none of this is in entry JS.
 */
export default function BlackHoleCanvas({ params }: { params?: SkinParams }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  // Primitives, so the effect only re-runs when an authored value changes.
  const { tilt, diskInner, diskOuter } = parseBlackHoleParams(params);

  useEffect(() => {
    const canvas = ref.current;
    const box = canvas?.parentElement;
    if (!canvas || !box) return;

    const hole = { ...DEFAULT_PARAMS, elevationDeg: tilt, rIn: diskInner, rOut: diskOuter };
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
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

    const measure = () => {
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (!cw || !ch) return;
      const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, (window.devicePixelRatio || 1) * DPR_FACTOR));
      const w = Math.max(1, Math.round(cw * scale));
      const h = Math.max(1, Math.round(ch * scale));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      // Size the hole to its box, but never let the disk run past the canvas.
      const rsPerCss = Math.max(
        SHADOW_RADIUS_RS / (SHADOW_SHARE * box.clientWidth),
        (hole.rOut * 1.12) / (0.5 * cw)
      );
      size = { w, h, rsPerPx: rsPerCss / scale };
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
      renderer.draw({ time, width: size.w, height: size.h, rsPerPx: size.rsPerPx, brand, band });
      if (!shown) {
        shown = true;
        setReady(true);
      }
      return true;
    };

    const running = () => onScreen && document.visibilityState === "visible" && !reduceMotion.matches;

    const tick = (now: number) => {
      raf = 0;
      if (!renderer) return;
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      time += dt;
      if (now - lastDraw >= 1000 / FPS - 2 || !shown) {
        lastDraw = now;
        // Theme (light/dark, accent) can change under us; re-read now and then.
        // The logo can load (and change size) after us, too.
        if (++frames % 90 === 0) {
          brand = readBrand(canvas);
          band = measureBand(canvas);
        }
        draw();
      }
      if (running() || !shown) raf = requestAnimationFrame(tick);
    };

    const kick = () => {
      if (!renderer || raf) return;
      last = 0;
      if (reduceMotion.matches) {
        time = STILL_TIME;
        // One more still once the logo has surely loaded, for the letter scrim.
        window.clearTimeout(stillTimer);
        stillTimer = window.setTimeout(() => {
          band = measureBand(canvas);
          if (renderer && !raf) draw();
        }, 2000);
        raf = requestAnimationFrame(function still() {
          raf = 0;
          if (!draw() && renderer) raf = requestAnimationFrame(still); // shaders still linking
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
    const onMotion = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      kick();
    };

    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    document.addEventListener("visibilitychange", onVisibility);
    reduceMotion.addEventListener("change", onMotion);

    const io = new IntersectionObserver((entries) => {
      onScreen = entries.some((e) => e.isIntersecting);
      kick();
    });
    io.observe(canvas);
    const ro = new ResizeObserver(() => {
      measure();
      if (!running()) {
        // Paused or still: redraw once at the new size.
        if (!raf && renderer) {
          raf = requestAnimationFrame(() => {
            raf = 0;
            draw();
          });
        }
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
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      document.removeEventListener("visibilitychange", onVisibility);
      reduceMotion.removeEventListener("change", onMotion);
      renderer?.dispose();
      renderer = null;
    };
  }, [tilt, diskInner, diskOuter]);

  return <canvas ref={ref} className={styles.glCanvas} data-ready={ready ? "true" : undefined} aria-hidden="true" />;
}
