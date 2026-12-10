"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight, Minus, Plus, RotateCcw } from "lucide-react";
import { restingRig, stepRig, type CameraPose, type RigState } from "@/components/features/title-theme/black-hole";
import type { SpinMode } from "@/lib/interstellar/kerr";
import { fallShift, fallStep } from "@/lib/interstellar/probe";
import { formatFactor, formatSpan } from "@/lib/interstellar/time-dilation";
import { cn } from "@/lib/utils";
import { HOLE_CHANGE_EVENT, type HoleTarget } from "./hole-canvas";
import {
  ARC_RS,
  DISK_IN_RS,
  DISK_OUT_RS,
  EINSTEIN_RS,
  ELEVATION_HIGH,
  ELEVATION_LOW,
  HOME_FRAME,
  MARKING_COPY,
  markingFrame,
  MARKINGS,
  orbitAt,
  SHADOW_RS,
  spinShapes,
  stagePlace,
  WIDE_MIN,
  ZOOM_MAX,
  ZOOM_MIN,
  type Frame,
  type MarkingId,
  type StagePlace,
} from "./markings";
import styles from "./science.module.css";
import { tourFrame, tourScene } from "./tour";

/**
 * Section 1 of the science page: the live black hole, to tour and to explore.
 *
 * - THE VIEW belongs to this component: one loop eases the camera (the
 *   renderer's own spring rig, `stepRig`), the zoom and the point in focus, and
 *   writes three custom properties on the stage (`--cx`, `--cy`, `--k`). The
 *   canvas, the markings (CSS `calc`), the SVG outlines and the fallback
 *   drawing all follow those numbers, so nothing is measured per frame and the
 *   dots stay on their features while the camera moves.
 * - Drag turns the camera (sideways: round the hole; up and down: over and
 *   under the disk). Pinch, ctrl + wheel or the buttons zoom. Left alone, the
 *   camera drifts slowly round. A click on empty space drops a probe.
 * - THE TOUR is seven steps: each moves the camera and flips the model's
 *   switches to show one thing. THE MARKINGS are seven dots on the model: each
 *   frames its feature, draws its outline and shows its card.
 * - Phones: one panel at a time under the model (tabs), so every control is one
 *   tap away with the model still in view.
 * - Every card and sentence is in the server HTML. The canvas is one lazy WebGL
 *   chunk; without WebGL2 the drawing stays and still pans, zooms and marks up.
 */

const LazyHoleCanvas = dynamic(() => import("./hole-canvas"), { ssr: false, loading: () => null });

export interface TourStep {
  id: string;
  heading: string;
  body: string;
  pose: { elevationDeg: number; zoom: number };
}

type Light = "film" | "colour" | "real";
type ModelStatus = "loading" | "live" | "failed";
type Mode = "tour" | "marks";
type Tab = Mode | "spin" | "light" | "orbit";

const TABS: { id: Tab; label: string }[] = [
  { id: "tour", label: "Tour" },
  { id: "marks", label: "Markings" },
  { id: "spin", label: "Spin" },
  { id: "light", label: "Light" },
  { id: "orbit", label: "Orbit" },
];

const SPIN_OPTIONS: { value: SpinMode; label: string; hint: string }[] = [
  { value: "none", label: "None", hint: "the live model" },
  { value: "film", label: "0.6", hint: "film's images" },
  { value: "gargantua", label: "Near max", hint: "Gargantua" },
];

/** The 2015 paper turns the shifts on in the same two steps: colour, then brightness too. */
const LIGHT_OPTIONS: { value: Light; label: string; hint: string }[] = [
  { value: "film", label: "As filmed", hint: "no shifts" },
  { value: "colour", label: "Colour", hint: "shifted" },
  { value: "real", label: "Real", hint: "and brightness" },
];

/** Degrees of camera turn per CSS px of drag. */
const DRAG_DEG = 0.28;
/** The idle drift round the hole, degrees a second, and how long after a touch it waits. */
const DRIFT_DEG = 1.1;
const DRIFT_WAIT_MS = 2600;
const ZOOM_STEP = 1.4;
/** How fast the point in focus glides: 1 - e^(-rate t). */
const FOCUS_RATE = 3.5;
/** Probe time: r_s / c per second of watching. */
const PROBE_RATE = 9;
const PROBE_HINT_WIDE = "Drag to look round. Click empty space to drop a probe.";
const PROBE_HINT_TOUCH = "Drag to look round. Tap empty space to drop a probe.";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function horizonsText(value: number): string {
  if (value - 1 < 0.01) return value.toFixed(5);
  return value.toFixed(value < 10 ? 2 : 1);
}

function rs(value: number): string {
  return value >= 0.995 && value < 1.005 ? "1" : value.toFixed(2).replace(/0$/, "");
}

/** The probe's colour as its light is stretched: white, amber, red, dark. */
function probeColour(g: number): string {
  const stops: [number, [number, number, number]][] = [
    [0, [90, 0, 0]],
    [0.3, [255, 60, 20]],
    [0.6, [255, 180, 90]],
    [0.9, [255, 255, 255]],
  ];
  const t = clamp(g, 0, 0.9);
  let i = 0;
  while (i < stops.length - 2 && t > (stops[i + 1]?.[0] ?? 1)) i += 1;
  const [a, ca] = stops[i] ?? [0, [0, 0, 0]];
  const [b, cb] = stops[i + 1] ?? [1, [255, 255, 255]];
  const u = (t - a) / (b - a);
  return `rgb(${ca.map((c, n) => Math.round(c + ((cb[n] ?? c) - c) * u)).join(" ")})`;
}

interface Probe {
  active: boolean;
  /** Unit direction from the hole, model coordinates (y up). */
  ux: number;
  uy: number;
  /** Where it was dropped, on screen (r_s) and as a radius. */
  screen0: number;
  r0: number;
  r: number;
}

export function Explorer({
  tour,
  heading,
  foot,
  drawing,
}: {
  /** The guided tour's steps, in order. */
  tour: TourStep[];
  /** The page's h1 block (server HTML). */
  heading: ReactNode;
  /** The line under the model on wide screens (server HTML). */
  foot: ReactNode;
  /** The server-rendered still drawing: the fallback under the canvas. */
  drawing: ReactNode;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<SVGGElement>(null);
  const probeDotRef = useRef<SVGPathElement>(null);
  const probeTrailRef = useRef<SVGLineElement>(null);
  const probeTextRef = useRef<HTMLParagraphElement>(null);

  const [wide, setWide] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [tab, setTab] = useState<Tab>("tour");
  const [mode, setMode] = useState<Mode>("tour");
  const [tourIndex, setTourIndex] = useState(0);
  /** The step's own switch (disk off, looped light only): on when the step opens. */
  const [stepOn, setStepOn] = useState(true);
  const [pinned, setPinned] = useState<MarkingId>("shadow");
  const [hover, setHover] = useState<MarkingId | null>(null);
  const [spin, setSpin] = useState<SpinMode>("none");
  const [light, setLight] = useState<Light>("film");
  const [orbitT, setOrbitT] = useState(0);
  const [model, setModel] = useState<ModelStatus>("loading");
  const spinName = useId();
  const lightName = useId();
  const orbitId = useId();
  const panelId = useId();

  const step = tour[tourIndex] ?? tour[0];
  const scene = tourScene(step?.id ?? "");
  const shapes = useMemo(() => spinShapes(spin), [spin]);
  const orbit = useMemo(() => orbitAt(orbitT, spin), [orbitT, spin]);
  const shown: MarkingId | null = hover ?? (mode === "tour" ? scene.show : pinned);
  const hideDisk = mode === "tour" && scene.hideDisk === true && stepOn;
  const loopedOnly = mode === "tour" && scene.loopedOnly === true && stepOn;

  const frame: Frame = useMemo(() => {
    if (mode === "tour" && step) return tourFrame(step.id, step.pose, wide);
    return markingFrame(pinned, wide, orbit.x);
  }, [mode, step, pinned, wide, orbit.x]);

  /* ───────────── The view: refs the loop reads, never React state ───────────── */

  const placeRef = useRef<StagePlace | null>(null);
  const frameRef = useRef<Frame>(HOME_FRAME);
  const userRef = useRef({ azimuth: 0, elevation: 0, zoom: 1, dragging: false, lastInput: 0 });
  const rigRef = useRef<RigState | null>(null);
  const focusRef = useRef({ x: 0, y: 0 });
  const modelRef = useRef<ModelStatus>("loading");
  const probeRef = useRef<Probe>({ active: false, ux: 0, uy: 0, screen0: 0, r0: 0, r: 0 });
  const targetRef = useRef<HoleTarget>({
    cx: 0,
    cy: 0,
    k: 0,
    camera: { elevationDeg: HOME_FRAME.elevationDeg, azimuthDeg: 0, rollDeg: 0 },
    moving: false,
    params: {},
    paramsVersion: 0,
    version: 0,
  });
  /** Starts the loop, or (reduced motion, hidden tab) snaps and redraws once. */
  const wakeRef = useRef<() => void>(() => undefined);

  // Where the hole sits at rest: from the stage box's size (the observer hands
  // it over, nothing is measured).
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const ro = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (!box || box.width <= 0 || box.height <= 0) return;
      placeRef.current = stagePlace(box.width, box.height);
      setWide(box.width >= WIDE_MIN);
      setPlaced(true);
      wakeRef.current();
    });
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  // A new step or marking: aim there, and hand the camera back from the reader.
  useEffect(() => {
    frameRef.current = frame;
    userRef.current.elevation = 0;
    userRef.current.zoom = 1;
    wakeRef.current();
  }, [frame]);

  // The renderer's switches.
  useEffect(() => {
    const t = targetRef.current;
    t.params = {
      rIn: DISK_IN_RS,
      rOut: DISK_OUT_RS,
      // Total brightness goes with the fourth power of the frequency shift.
      beam: light === "real" ? 4 : 0,
      shift: light === "film" ? 0 : 1,
      gravRedshift: light !== "film",
      // At the film's exposure and bloom everything burns toward white and the
      // colour split is lost, so the shifted views are exposed for colour.
      exposure: light === "film" ? 1.85 : 1.05,
      bloom: light === "film" ? 1 : 0.55,
      // With the disk off, the lensed stars are the whole picture.
      stars: hideDisk ? 2.6 : 1,
      disk: !hideDisk,
      loopedOnly,
    };
    t.paramsVersion += 1;
    t.version += 1;
    window.dispatchEvent(new Event(HOLE_CHANGE_EVENT));
  }, [light, hideDisk, loopedOnly]);

  useEffect(() => {
    modelRef.current = model;
  }, [model]);

  // The loop.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let last = 0;
    let onScreen = true;
    let written = "";

    const goal = (): CameraPose => {
      const f = frameRef.current;
      const u = userRef.current;
      return {
        elevationDeg: clamp(f.elevationDeg + u.elevation, ELEVATION_LOW, ELEVATION_HIGH),
        azimuthDeg: u.azimuth,
        rollDeg: 0,
        zoom: clamp(f.zoom * u.zoom, ZOOM_MIN, ZOOM_MAX),
        timeRate: 1,
      };
    };

    /** Writes the view to the stage, the outlines and the canvas's target. */
    const apply = (moving: boolean) => {
      const place = placeRef.current;
      const rig = rigRef.current;
      if (!place || !rig) return;
      const k = place.k * rig.pose.zoom;
      const cx = place.cx - focusRef.current.x * k;
      const cy = place.cy + focusRef.current.y * k;
      const flip = rig.pose.elevationDeg < 0 ? -1 : 1;
      const key = `${cx.toFixed(2)} ${cy.toFixed(2)} ${k.toFixed(3)} ${flip}`;
      if (key !== written) {
        written = key;
        stage.style.setProperty("--cx", `${cx.toFixed(2)}px`);
        stage.style.setProperty("--cy", `${cy.toFixed(2)}px`);
        stage.style.setProperty("--k", `${k.toFixed(3)}px`);
        stage.style.setProperty("--flip", String(flip));
        groupRef.current?.setAttribute("transform", `translate(${cx.toFixed(2)} ${cy.toFixed(2)}) scale(${k.toFixed(3)} ${(-k).toFixed(3)})`);
      }
      const t = targetRef.current;
      t.cx = cx;
      t.cy = cy;
      t.k = k;
      t.camera = { elevationDeg: rig.pose.elevationDeg, azimuthDeg: rig.pose.azimuthDeg, rollDeg: 0 };
      t.moving = moving;
      t.version += 1;
    };

    const stepProbe = (dt: number) => {
      const p = probeRef.current;
      const dot = probeDotRef.current;
      if (!p.active || !dot) return;
      p.r = fallStep(p.r, p.r0, dt * PROBE_RATE);
      const g = fallShift(p.r, p.r0);
      // On screen it creeps from where it was dropped to the shadow's edge,
      // where bent light piles up everything that is about to cross.
      const at = SHADOW_RS + ((p.r - 1) * (p.screen0 - SHADOW_RS)) / (p.r0 - 1);
      dot.setAttribute("d", `M${(p.ux * at).toFixed(3)} ${(p.uy * at).toFixed(3)} h0`);
      dot.style.stroke = probeColour(g);
      dot.style.opacity = String(clamp(g * 2.2, 0, 1));
      probeTrailRef.current?.setAttribute("x2", (p.ux * at).toFixed(3));
      probeTrailRef.current?.setAttribute("y2", (p.uy * at).toFixed(3));
      const text = probeTextRef.current;
      if (g < 0.04) {
        p.active = false;
        dot.style.opacity = "0";
        probeTrailRef.current?.style.setProperty("opacity", "0");
        if (text) text.textContent = "The probe never seems to cross: its last light fades at the shadow's edge.";
      } else if (text) {
        text.textContent = `Probe at ${p.r.toFixed(2)} horizon radii: you see its clock run ${(1 / g).toFixed(1)}× slow and its light ${(1 / g).toFixed(1)}× redder.`;
      }
    };

    const running = () => onScreen && document.visibilityState === "visible" && !reduce.matches;

    const tick = (now: number) => {
      raf = 0;
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      const u = userRef.current;
      const idle = !u.dragging && now - u.lastInput > DRIFT_WAIT_MS && modelRef.current === "live";
      if (idle) u.azimuth += DRIFT_DEG * dt;
      const target = goal();
      rigRef.current ??= restingRig(target);
      const rig = stepRig(rigRef.current, target, dt);
      const f = frameRef.current;
      const ease = 1 - Math.exp(-FOCUS_RATE * dt);
      focusRef.current.x += (f.fx - focusRef.current.x) * ease;
      focusRef.current.y += (f.fy - focusRef.current.y) * ease;
      const moving =
        u.dragging ||
        Math.abs(rig.velocity.elevationDeg) + Math.abs(rig.velocity.zoom) * 30 > 0.5 ||
        Math.abs(rig.velocity.azimuthDeg) > DRIFT_DEG * 2;
      apply(moving);
      stepProbe(dt);
      if (running()) raf = requestAnimationFrame(tick);
    };

    /** No animation (reduced motion): jump to the view asked for and draw once. */
    const snap = () => {
      const target = goal();
      rigRef.current = restingRig(target);
      focusRef.current = { x: frameRef.current.fx, y: frameRef.current.fy };
      apply(false);
      window.dispatchEvent(new Event(HOLE_CHANGE_EVENT));
    };

    const wake = () => {
      if (running()) {
        if (!raf) {
          last = 0;
          raf = requestAnimationFrame(tick);
        }
      } else if (reduce.matches) {
        snap();
      }
    };
    wakeRef.current = wake;

    const io = new IntersectionObserver((entries) => {
      onScreen = entries.some((e) => e.isIntersecting);
      wake();
    });
    io.observe(stage);
    document.addEventListener("visibilitychange", wake);
    reduce.addEventListener("change", wake);
    // ctrl + wheel (and a trackpad pinch, which arrives as one) zooms; a plain
    // wheel is left to scroll the page.
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const u = userRef.current;
      u.zoom = clamp(u.zoom * Math.exp(-e.deltaY * 0.01), ZOOM_MIN / 2, ZOOM_MAX);
      u.lastInput = performance.now();
      wake();
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    wake();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", wake);
      reduce.removeEventListener("change", wake);
      stage.removeEventListener("wheel", onWheel);
    };
  }, []);

  /* ───────────── Hands on the model ───────────── */

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ x: 0, y: 0, azimuth: 0, elevation: 0, zoom: 1, span: 0, moved: false });

  const startGesture = () => {
    const pts = [...pointers.current.values()];
    const u = userRef.current;
    const a = pts[0];
    const b = pts[1];
    if (!a) return;
    gesture.current = {
      x: b ? (a.x + b.x) / 2 : a.x,
      y: b ? (a.y + b.y) / 2 : a.y,
      azimuth: u.azimuth,
      elevation: u.elevation,
      zoom: u.zoom,
      span: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0,
      moved: gesture.current.moved || Boolean(b),
    };
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.target instanceof Element && event.target.closest("button")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 1) gesture.current.moved = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    startGesture();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const pts = [...pointers.current.values()];
    const a = pts[0];
    const b = pts[1];
    if (!a) return;
    const g = gesture.current;
    const x = b ? (a.x + b.x) / 2 : a.x;
    const y = b ? (a.y + b.y) / 2 : a.y;
    const dx = x - g.x;
    const dy = y - g.y;
    if (!g.moved && Math.hypot(dx, dy) < 5) return;
    g.moved = true;
    const u = userRef.current;
    u.dragging = true;
    u.lastInput = performance.now();
    u.azimuth = g.azimuth - dx * DRAG_DEG;
    // Pulling the picture down lifts the camera over the disk.
    const base = frameRef.current.elevationDeg;
    u.elevation = clamp(base + g.elevation + dy * DRAG_DEG, ELEVATION_LOW, ELEVATION_HIGH) - base;
    if (b && g.span > 0) {
      u.zoom = clamp((g.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / g.span, ZOOM_MIN / 2, ZOOM_MAX);
    }
    wakeRef.current();
  };

  const dropProbe = (clientX: number, clientY: number, box: DOMRect) => {
    const t = targetRef.current;
    if (!(t.k > 0) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const x = (clientX - box.left - t.cx) / t.k;
    const y = -(clientY - box.top - t.cy) / t.k;
    const radius = Math.hypot(x, y);
    if (radius < SHADOW_RS + 0.6) return;
    probeRef.current = { active: true, ux: x / radius, uy: y / radius, screen0: radius, r0: radius, r: radius };
    const trail = probeTrailRef.current;
    if (trail) {
      trail.setAttribute("x1", x.toFixed(3));
      trail.setAttribute("y1", y.toFixed(3));
      trail.setAttribute("x2", x.toFixed(3));
      trail.setAttribute("y2", y.toFixed(3));
      trail.style.opacity = "1";
    }
    wakeRef.current();
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(event.pointerId)) return;
    const wasClick = !gesture.current.moved && event.type === "pointerup";
    if (pointers.current.size === 0) {
      userRef.current.dragging = false;
      userRef.current.lastInput = performance.now();
      if (wasClick) dropProbe(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect());
    } else {
      startGesture();
    }
  };

  const zoomBy = (factor: number) => {
    const u = userRef.current;
    const f = frameRef.current.zoom;
    u.zoom = clamp(f * u.zoom * factor, ZOOM_MIN, ZOOM_MAX) / f;
    u.lastInput = performance.now();
    wakeRef.current();
  };

  const resetView = () => {
    const u = userRef.current;
    u.elevation = 0;
    u.zoom = 1;
    u.azimuth = Math.round(u.azimuth / 360) * 360;
    u.lastInput = performance.now();
    wakeRef.current();
  };

  /* ───────────── Tour and markings ───────────── */

  const onStatus = useCallback((status: "live" | "failed") => setModel(status), []);

  const openStep = (index: number) => {
    const next = tour[index];
    if (!next) return;
    const nextScene = tourScene(next.id);
    setTourIndex(index);
    setStepOn(true);
    setLight(nextScene.light);
    setSpin(nextScene.spin);
    if (nextScene.show === "miller") setOrbitT(0);
    setHover(null);
    setMode("tour");
    setTab("tour");
  };

  const openMarking = (id: MarkingId) => {
    setHover(null);
    setPinned(id);
    setMode("marks");
    setTab("marks");
  };

  const chooseTab = (next: Tab) => {
    if (next === "tour") openStep(tourIndex);
    else if (next === "marks") openMarking(pinned);
    else setTab(next);
  };

  const markIndex = Math.max(0, MARKING_COPY.findIndex((m) => m.id === pinned));
  const stepMarking = (by: number) => {
    const next = MARKING_COPY[(markIndex + by + MARKING_COPY.length) % MARKING_COPY.length];
    if (next) openMarking(next.id);
  };

  const failed = model === "failed";
  const diskEdge = MARKINGS.find((m) => m.id === "disk")?.x ?? -3.6;
  const millerDot = MARKINGS.find((m) => m.id === "miller");
  const lastStep = tourIndex === tour.length - 1;
  const arc = ARC_RS + 0.5;

  const lightSegments = (name: string) => (
    <div className={styles.segments} data-count="3">
      {LIGHT_OPTIONS.map((option) => (
        <label key={option.value} className={styles.segment}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={light === option.value}
            onChange={() => setLight(option.value)}
            className="sr-only"
          />
          <span className="text-sm font-medium">{option.label}</span>
          <span className="text-xs text-muted-foreground">{option.hint}</span>
        </label>
      ))}
    </div>
  );

  return (
    <section className={styles.explorer} aria-labelledby="science-heading" data-model={model} data-light={light}>
      <div className={styles.head}>{heading}</div>

      <div
        ref={stageRef}
        className={cn(styles.stage, model === "live" && styles.stageLive)}
        data-placed={placed ? "" : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className={styles.drawing} aria-hidden="true">
          {drawing}
        </div>
        <LazyHoleCanvas targetRef={targetRef} onStatus={onStatus} />

        <svg className={styles.overlay} aria-hidden="true" focusable="false">
          <g ref={groupRef}>
            {/* Spin: where a spinning hole's shadow would be. */}
            {spin !== "none" && <path d={shapes.shadow} className={styles.lineSpin} />}

            {(shown === "shadow" || hideDisk) && (
              <>
                <circle r={SHADOW_RS} className={styles.lineSeen} />
                <circle r={1.5} className={styles.lineTrue} />
              </>
            )}
            {shown === "horizon" && <circle r={shapes.horizon} className={styles.lineTrueFill} />}
            {shown === "disk" && (
              <path d={`M${diskEdge} 0.55 V-0.55 M${-diskEdge} 0.55 V-0.55`} className={styles.lineSeenBold} />
            )}
            {shown === "arc" && (
              <path
                className={cn(styles.lineSeenBold, styles.flips)}
                d={`M${-arc * 0.94} ${arc * 0.34} A${arc} ${arc} 0 0 0 ${arc * 0.94} ${arc * 0.34}`}
              />
            )}
            {shown === "ring" && <circle r={EINSTEIN_RS} className={styles.lineSeen} />}
            {shown === "ergosphere" && (
              <>
                {shapes.ergosphere && <path d={shapes.ergosphere} className={styles.lineTrueFill} />}
                <circle r={shapes.horizon} className={styles.lineTrue} />
              </>
            )}

            {/* The planet on its orbit, and the line from its dot. */}
            {millerDot && shown === "miller" && (
              <>
                <path d={`M${millerDot.x} ${millerDot.y} L${orbit.x} 0`} className={styles.linePlanet} />
                {/* A zero-length round-capped stroke: a dot whose size ignores the zoom. */}
                <path d={`M${orbit.x} 0 h0`} className={styles.planetRim} />
                <path d={`M${orbit.x} 0 h0`} className={styles.planet} />
              </>
            )}

            {/* The probe (drawn by the loop). */}
            <line ref={probeTrailRef} className={styles.probeTrail} style={{ opacity: 0 }} />
            <path ref={probeDotRef} d="M0 0 h0" className={styles.probe} style={{ opacity: 0 }} />
          </g>
        </svg>

        {MARKINGS.map((marking) => (
          <button
            key={marking.id}
            type="button"
            className={styles.marker}
            data-side={marking.side}
            data-marking={marking.id}
            aria-pressed={shown === marking.id}
            style={{ "--mx": marking.x, "--my": marking.y } as CSSProperties}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") setHover(marking.id);
            }}
            onPointerLeave={() => setHover(null)}
            onClick={() => openMarking(marking.id)}
          >
            <span className={styles.markerDot} aria-hidden="true" />
            <span className={styles.markerLabel}>{marking.label}</span>
          </button>
        ))}

        <div className={styles.viewButtons} role="group" aria-label="View">
          <button type="button" className={styles.viewButton} onClick={() => zoomBy(ZOOM_STEP)} aria-label="Zoom in">
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" className={styles.viewButton} onClick={() => zoomBy(1 / ZOOM_STEP)} aria-label="Zoom out">
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" className={styles.viewButton} onClick={resetView} aria-label="Reset the view">
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className={styles.stageNote}>
          <p className={styles.stageHint}>
            <span data-hint="pointer">{PROBE_HINT_WIDE}</span>
            <span data-hint="touch">{PROBE_HINT_TOUCH}</span>
            <span data-hint="still">Motion is reduced: the model shows still views.</span>
          </p>
          <p ref={probeTextRef} className={styles.probeText} aria-live="polite" />
        </div>
      </div>

      <div className={styles.column}>
        <div className={styles.tabs} role="tablist" aria-label="What to look at">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`${panelId}-tab-${item.id}`}
              aria-selected={tab === item.id}
              aria-controls={`${panelId}-${item.id === "marks" ? "tour" : item.id}`}
              data-tab={item.id}
              className={styles.tab}
              onClick={() => chooseTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div
          id={`${panelId}-tour`}
          role="tabpanel"
          aria-labelledby={`${panelId}-tab-${mode}`}
          className={styles.panel}
          data-open={tab === "tour" || tab === "marks"}
        >
          {/* The tour: every step is in the HTML; one shows. */}
          <div className={styles.cards} aria-live="polite" hidden={mode !== "tour"}>
            {tour.map((item, index) => (
              <article key={item.id} hidden={index !== tourIndex} className={styles.card}>
                <h2 className={styles.cardTitle}>{item.heading}</h2>
                <p className={styles.cardBody}>{item.body}</p>
              </article>
            ))}
            {scene.hideDisk && (
              <button type="button" className={styles.chip} aria-pressed={!stepOn} onClick={() => setStepOn(!stepOn)}>
                Put the disk back
              </button>
            )}
            {scene.loopedOnly && (
              <button type="button" className={styles.chip} aria-pressed={!stepOn} onClick={() => setStepOn(!stepOn)}>
                Show all the light
              </button>
            )}
            {step?.id === "accurate" && <div className={styles.narrowOnly}>{lightSegments(`${lightName}-tour`)}</div>}
          </div>
          <div className={styles.cards} aria-live="polite" hidden={mode !== "marks"}>
            {MARKING_COPY.map((marking) => (
              <article key={marking.id} hidden={marking.id !== (hover ?? pinned)} className={styles.card}>
                <h2 className={styles.cardTitle}>{marking.heading}</h2>
                <p className={styles.cardBody}>{marking.body}</p>
                <p className={styles.cardNote}>{marking.note}</p>
                {marking.id === "ergosphere" && spin === "none" && (
                  <button type="button" className={styles.chip} onClick={() => setSpin("gargantua")}>
                    Spin the hole to see it
                  </button>
                )}
              </article>
            ))}
          </div>

          {mode === "tour" ? (
            <div className={styles.cardNav}>
              <button
                type="button"
                className={styles.navButton}
                onClick={() => openStep(tourIndex - 1)}
                disabled={tourIndex === 0}
                aria-label="Previous step"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="text-xs tabular-nums text-muted-foreground">
                {tourIndex + 1} of {tour.length}
              </span>
              {lastStep ? (
                <button type="button" className={styles.nextButton} onClick={() => openMarking("miller")}>
                  Explore on your own
                </button>
              ) : (
                <button type="button" className={styles.nextButton} onClick={() => openStep(tourIndex + 1)}>
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          ) : (
            <div className={styles.cardNav}>
              <button type="button" className={styles.navButton} onClick={() => stepMarking(-1)} aria-label="Previous marking">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="text-xs tabular-nums text-muted-foreground">
                {markIndex + 1} of {MARKING_COPY.length}
              </span>
              <button type="button" className={styles.navButton} onClick={() => stepMarking(1)} aria-label="Next marking">
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className={styles.key}>
                <span className={styles.keySeen} aria-hidden="true" /> as it looks
                <span className={styles.keyTrue} aria-hidden="true" /> true size
              </span>
            </div>
          )}
        </div>

        <fieldset id={`${panelId}-spin`} className={cn(styles.panel, styles.control)} data-open={tab === "spin"}>
          <legend className={styles.controlTitle}>Spin</legend>
          <div className={styles.segments} data-count="3">
            {SPIN_OPTIONS.map((option) => (
              <label key={option.value} className={styles.segment}>
                <input
                  type="radio"
                  name={spinName}
                  value={option.value}
                  checked={spin === option.value}
                  onChange={() => {
                    setSpin(option.value);
                    setMode("marks");
                    if (pinned !== "miller" && pinned !== "horizon" && pinned !== "ergosphere") setPinned("shadow");
                  }}
                  className="sr-only"
                />
                <span className="text-sm font-medium">{option.label}</span>
                <span className="text-xs text-muted-foreground">{option.hint}</span>
              </label>
            ))}
          </div>
          <dl className={styles.figures}>
            <div>
              <dt>Horizon</dt>
              <dd>{rs(shapes.horizon)} r</dd>
            </div>
            <div>
              <dt>Closest orbit</dt>
              <dd>{rs(shapes.isco)} r</dd>
            </div>
            <div>
              <dt>Clocks there</dt>
              <dd>{formatFactor(shapes.iscoSlowdown)}× slow</dd>
            </div>
          </dl>
          <p className={styles.controlText}>
            Spin drags light round: the shadow flattens on the side turning toward you. The dashed
            blue line shows it; the live picture stays unspun. r: the horizon with no spin.
          </p>
        </fieldset>

        <fieldset
          id={`${panelId}-light`}
          className={cn(styles.panel, styles.control)}
          data-open={tab === "light"}
          disabled={failed}
        >
          <legend className={styles.controlTitle}>Light</legend>
          {lightSegments(lightName)}
          <p className={styles.controlText}>
            Gas on the left comes at you at half the speed of light: hotter, whiter and brighter
            there, redder and dimmer on the right. The film left both out.
          </p>
          {failed && (
            <p className="text-xs text-muted-foreground" data-no-model="">
              The live model needs WebGL2. The drawing shows the film&apos;s version.
            </p>
          )}
        </fieldset>

        <div id={`${panelId}-orbit`} className={cn(styles.panel, styles.control)} data-open={tab === "orbit"}>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor={orbitId} className={styles.controlTitle}>
              Orbit
            </label>
            <output htmlFor={orbitId} className={cn(styles.controlValue, "text-xs tabular-nums")}>
              {orbit.innermost ? "closest stable orbit" : `${horizonsText(orbit.horizons)} horizon radii out`}
            </output>
          </div>
          <input
            id={orbitId}
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={orbitT}
            onChange={(event) => {
              setOrbitT(Number(event.target.value));
              setHover(null);
              setPinned("miller");
              setMode("marks");
            }}
            className={styles.range}
          />
          <p className={styles.dilation} aria-live="polite">
            <span className={cn(styles.dilationValue, "tabular-nums")}>{formatFactor(orbit.slowdown)}×</span>
            <span className={styles.dilationText}>
              slower than far away. One hour here is{" "}
              <strong className="tabular-nums">{formatSpan(orbit.slowdown, 2)}</strong> on Earth.
            </span>
          </p>
        </div>
      </div>

      <div className={styles.foot}>{foot}</div>
    </section>
  );
}
