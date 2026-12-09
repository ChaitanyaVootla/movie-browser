"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import {
  attachRigInputs,
  createBlackHoleRenderer,
  DEFAULT_PARAMS,
  restingRig,
  rigSpeed,
  stepRig,
  targetPose,
  type BlackHoleRenderer,
  type CameraPose,
  type RigInputs,
} from "@/components/features/title-theme/black-hole";
import { holePlace, STAGE_CHANGE_EVENT, type StageTarget } from "./stage-target";

/**
 * Drives the title page's black-hole renderer for the Interstellar Spotlight
 * page, through that folder's public entry (`title-theme/black-hole/index.ts`,
 * another owner's code; nothing else in the folder is imported).
 *
 * - ONE renderer for the page's life. The explainer's switches (beaming, colour
 *   shift, gravitational redshift, disk, looped-only light) go through
 *   `renderer.setParams`: uniforms only, no rebuild, no blank frame.
 * - The camera is aimed by the step in view (`stateRef`); only in the hero does
 *   the visitor's pointer orbit it and a held press fall in.
 * - The hole is placed per step with `FrameInput.center` (eased), so the canvas
 *   itself never moves.
 * - It stops when the canvas is off screen or the tab is hidden. With reduced
 *   motion it draws one still frame per change and never animates.
 */

const FPS = 30;
const FPS_MOVING = 60;
const FPS_CHEAP = 24;
const MOVING_SPEED = 3;
const MIN_SCALE = 0.6;
const MAX_SCALE = 0.85;
const CHEAP_SCALE = 0.5;
const DPR_FACTOR = 0.6;
/** Frame interval (ms, median over a window) above which the page goes cheap. */
const SLOW_FRAME_MS = 48;
const STILL_TIME = 7;
/** The pointer's orbit in the hero, degrees either side. */
const HERO_ORBIT = 26;
/** The disk's outer radius as a share of the canvas width (and of the height). */
const DISK_SHARE_W = 0.4;
/** On a portrait screen the disk may run closer to the edges. */
const DISK_SHARE_W_PORTRAIT = 0.47;
const DISK_SHARE_H = 0.7;
/** Wide layout (words beside the hole) from this canvas width, CSS px. */
const WIDE_MIN = 1024;
/** How fast the hole glides to a new place: 1 - e^(-rate t). */
const PLACE_RATE = 3.2;
const NO_BAND = [0, 0, 0, 0] as const;
/** The disk's tint (sRGB): the film's warm white-gold. */
const DISK_TINT = [246, 207, 150] as const;

export interface HoleCanvasProps {
  stateRef: RefObject<StageTarget>;
  /** The hero element: where the pointer orbits the camera and a press falls in. */
  heroRef: RefObject<HTMLElement | null>;
  /** "live" once a frame is on the canvas, "failed" when WebGL2 or the shader is missing. */
  onStatus: (status: "live" | "failed") => void;
}

export default function HoleCanvas({ stateRef, heroRef, onStatus }: HoleCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const toCamera = (pose: StageTarget["pose"]): CameraPose => ({
      elevationDeg: pose.elevationDeg,
      azimuthDeg: pose.azimuthDeg,
      rollDeg: pose.rollDeg,
      zoom: pose.zoom,
      timeRate: 1,
    });
    const rig = restingRig(toCamera(stateRef.current.pose));
    let renderer: BlackHoleRenderer | null = null;
    let inputs: RigInputs | null = null;
    let raf = 0;
    let disposed = false;
    let onScreen = true;
    let shown = false;
    let time = STILL_TIME;
    let last = 0;
    let lastDraw = 0;
    let cheap = false;
    let drawnVersion = -1;
    let appliedVersion = -1;
    const intervals: number[] = [];
    let size = { w: 0, h: 0, rsPerPx: 0, wide: true };
    /** The hole's centre (share of the canvas) and size now, eased toward the target. */
    let place: { x: number; y: number; scale: number } | null = null;

    const still = () => reduceMotion.matches;

    const measure = () => {
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (!cw || !ch) return;
      const cap = cheap ? CHEAP_SCALE : MAX_SCALE;
      const scale = Math.min(cap, Math.max(Math.min(cap, MIN_SCALE), (window.devicePixelRatio || 1) * DPR_FACTOR));
      const w = Math.max(1, Math.round(cw * scale));
      const h = Math.max(1, Math.round(ch * scale));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      const shareW = cw < ch ? DISK_SHARE_W_PORTRAIT : DISK_SHARE_W;
      const rOut = DEFAULT_PARAMS.rOut;
      const rsPerCss = Math.max(rOut / (shareW * cw), rOut / (DISK_SHARE_H * ch));
      size = { w, h, rsPerPx: rsPerCss / scale, wide: cw >= WIDE_MIN };
    };

    const fail = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      renderer?.dispose();
      renderer = null;
      if (!disposed) {
        setReady(false);
        onStatus("failed");
      }
    };

    /** Pushes the step's switches to the renderer once per change (uniforms only). */
    const applyParams = () => {
      const s = stateRef.current;
      if (!renderer || s.version === appliedVersion) return;
      appliedVersion = s.version;
      renderer.setParams(s.params);
    };

    const target = (): CameraPose => {
      const s = stateRef.current;
      const base = toCamera(s.pose);
      if (!s.interactive || still()) return base;
      const asked = targetPose({
        tilt: base.elevationDeg,
        roll: base.rollDeg,
        orbit: HERO_ORBIT,
        pointer: inputs?.pointer ?? null,
        extraAzimuth: inputs?.extraAzimuth ?? 0,
        extraElevation: inputs?.extraElevation ?? 0,
        scroll: 0,
        falling: inputs?.falling ?? false,
      });
      return {
        ...asked,
        azimuthDeg: asked.azimuthDeg + base.azimuthDeg,
        zoom: asked.zoom * base.zoom,
      };
    };

    /** Eases the hole toward its place for this step (snaps when still). */
    const stepPlace = (dt: number) => {
      const goal = holePlace(stateRef.current.layout, size.wide, stateRef.current.band);
      if (!place || still()) {
        place = { ...goal };
        return;
      }
      const k = 1 - Math.exp(-PLACE_RATE * dt);
      place = {
        x: place.x + (goal.x - place.x) * k,
        y: place.y + (goal.y - place.y) * k,
        scale: place.scale + (goal.scale - place.scale) * k,
      };
    };

    const draw = () => {
      if (!renderer || !size.w) return false;
      try {
        if (!renderer.ready()) return false;
      } catch {
        fail(); // shader failed to compile: the drawing underneath stays
        return false;
      }
      applyParams();
      if (!place) stepPlace(0);
      const at = place ?? { x: 0.5, y: 0.5, scale: 1 };
      const pose = rig.pose;
      renderer.draw({
        time,
        width: size.w,
        height: size.h,
        rsPerPx: size.rsPerPx / (pose.zoom * at.scale),
        brand: DISK_TINT,
        band: NO_BAND,
        camera: pose,
        samples: cheap ? 1 : 2,
        fade: 1,
        // GL y runs up from the bottom.
        center: [at.x * size.w, (1 - at.y) * size.h],
      });
      if (!shown) {
        shown = true;
        setReady(true);
        onStatus("live");
      }
      return true;
    };

    const running = () => onScreen && document.visibilityState === "visible" && !still();

    const govern = (dtMs: number) => {
      if (cheap || dtMs <= 0) return;
      intervals.push(dtMs);
      if (intervals.length < 45) return;
      const sorted = [...intervals].sort((a, b) => a - b);
      intervals.length = 0;
      if ((sorted[Math.floor(sorted.length / 2)] ?? 0) > SLOW_FRAME_MS) {
        cheap = true;
        measure();
      }
    };

    const tick = (now: number) => {
      raf = 0;
      if (!renderer) return;
      const dtMs = last ? now - last : 0;
      const dt = Math.min(dtMs / 1000, 0.1);
      last = now;
      inputs?.update(dt);
      stepRig(rig, target(), dt);
      stepPlace(dt);
      time += dt * rig.pose.timeRate;
      const fps = cheap ? FPS_CHEAP : rigSpeed(rig) > MOVING_SPEED ? FPS_MOVING : FPS;
      if (now - lastDraw >= 1000 / fps - 2 || !shown) {
        if (lastDraw) govern(now - lastDraw);
        lastDraw = now;
        draw();
      }
      if (running() || !shown) raf = requestAnimationFrame(tick);
    };

    /** Reduced motion: snap to the step's pose and place, draw one frame per change. */
    const drawStill = () => {
      const s = stateRef.current;
      if (s.version === drawnVersion && shown) return;
      Object.assign(rig, restingRig(toCamera(s.pose)));
      place = null;
      time = STILL_TIME;
      raf = requestAnimationFrame(function stillFrame() {
        raf = 0;
        if (draw()) drawnVersion = s.version;
        else if (renderer) raf = requestAnimationFrame(stillFrame); // shaders still linking
      });
    };

    const kick = () => {
      if (!renderer || raf) return;
      last = 0;
      lastDraw = 0;
      if (still()) {
        drawStill();
        return;
      }
      if (running() || !shown) raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (disposed || renderer) return;
      try {
        renderer = createBlackHoleRenderer(canvas, DEFAULT_PARAMS);
      } catch {
        renderer = null; // no WebGL2: the drawing stays
        onStatus("failed");
        return;
      }
      measure();
      kick();
    };

    const onLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      raf = 0;
      renderer = null;
      shown = false;
      appliedVersion = -1;
      setReady(false);
    };
    const onRestored = () => start();
    const onVisibility = () => kick();
    const restart = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      kick();
    };
    // The page says when the step or a switch changed. The animated loop reads
    // the ref every frame; a paused or still canvas needs one more frame.
    const onStageChange = () => {
      if (still()) {
        cancelAnimationFrame(raf);
        raf = 0;
        drawStill();
      } else if (!running() && renderer && !raf) {
        raf = requestAnimationFrame(() => {
          raf = 0;
          draw();
        });
      } else {
        kick();
      }
    };

    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    document.addEventListener("visibilitychange", onVisibility);
    reduceMotion.addEventListener("change", restart);
    window.addEventListener(STAGE_CHANGE_EVENT, onStageChange);

    const hero = heroRef.current;
    if (hero && !reduceMotion.matches) {
      inputs = attachRigInputs({
        hero,
        orbit: HERO_ORBIT,
        holeCenter: () => {
          const r = canvas.getBoundingClientRect();
          const at = place ?? holePlace(stateRef.current.layout, size.wide, stateRef.current.band);
          return { x: r.left + r.width * at.x, y: r.top + r.height * at.y };
        },
      });
    }

    const io = new IntersectionObserver((entries) => {
      onScreen = entries.some((e) => e.isIntersecting);
      kick();
    });
    io.observe(canvas);
    const ro = new ResizeObserver(() => {
      measure();
      if (!running() && !raf && renderer) {
        raf = requestAnimationFrame(() => {
          raf = 0;
          draw();
        });
      }
    });
    ro.observe(canvas);

    // The hole IS the hero: start on the next frame rather than waiting for an
    // idle slot, so the shaders begin compiling as early as possible.
    const first = requestAnimationFrame(start);

    return () => {
      disposed = true;
      cancelAnimationFrame(first);
      cancelAnimationFrame(raf);
      inputs?.dispose();
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      document.removeEventListener("visibilitychange", onVisibility);
      reduceMotion.removeEventListener("change", restart);
      window.removeEventListener(STAGE_CHANGE_EVENT, onStageChange);
      renderer?.dispose();
      renderer = null;
    };
  }, [stateRef, heroRef, onStatus]);

  return (
    <canvas
      ref={ref}
      data-hole-canvas=""
      data-ready={ready ? "true" : undefined}
      aria-hidden="true"
    />
  );
}
