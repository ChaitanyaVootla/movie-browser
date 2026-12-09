"use client";

import dynamic from "next/dynamic";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { LiveParams } from "@/components/features/title-theme/black-hole";
import type { HolePose, ScienceControl } from "@/lib/universes";
import { cn } from "@/lib/utils";
import styles from "./science.module.css";
import {
  BEAM_POWER,
  SHIFT_POWER,
  STAGE_CHANGE_EVENT,
  type Beaming,
  type ColourShift,
  type StageTarget,
} from "./stage-target";

/**
 * The pinned stage of the Interstellar page: ONE live black hole behind the
 * hero and every explainer step. The canvas sits in a sticky box; the hero and
 * the steps scroll over it, and the step crossing the middle of the screen
 * aims the camera and sets the renderer's switches. The words are server HTML
 * passed in as children; the canvas only decorates them.
 *
 * The canvas and its shader live in their own lazy chunk (ssr: false). Until it
 * draws, and wherever WebGL2 is missing, the server-rendered drawing shows.
 */

const LazyHoleCanvas = dynamic(() => import("./hole-canvas"), { ssr: false, loading: () => null });

export interface StepPose {
  id: string;
  pose: HolePose;
  control?: ScienceControl;
}

export type ModelStatus = "loading" | "live" | "failed";

interface StageControls {
  active: string;
  height: number;
  setHeight: (value: number) => void;
  beaming: Beaming;
  setBeaming: (value: Beaming) => void;
  shift: ColourShift;
  setShift: (value: ColourShift) => void;
  gravity: boolean;
  setGravity: (value: boolean) => void;
  hideDisk: boolean;
  setHideDisk: (value: boolean) => void;
  loopedOnly: boolean;
  setLoopedOnly: (value: boolean) => void;
  /** "loading" until the live model draws; "failed" without WebGL2. */
  model: ModelStatus;
}

const StageContext = createContext<StageControls | null>(null);

export function useStage(): StageControls | null {
  return useContext(StageContext);
}

const HERO = "hero";

/**
 * Phones: the share of the screen height above a step's card once it is pinned
 * to the bottom (its CSS `bottom` offset plus its height), so the canvas can
 * fit the hole into it. Null on wide screens (the words sit beside the hole).
 */
function freeBand(root: HTMLElement | null, active: string): number | null {
  if (!root || active === HERO || window.innerWidth >= 1024) return null;
  const card = root.querySelector<HTMLElement>(`[data-hole-step="${active}"] > div`);
  if (!card) return null;
  const vh = window.innerHeight;
  const bottom = Number.parseFloat(getComputedStyle(card).bottom) || 0;
  return Math.max(0, (vh - bottom - card.offsetHeight) / vh);
}

function poseFor(
  active: string,
  heroPose: HolePose,
  steps: readonly StepPose[],
  height: number
): HolePose {
  if (active === HERO) return heroPose;
  const step = steps.find((s) => s.id === active);
  if (!step) return heroPose;
  return step.control === "height" ? { ...step.pose, elevationDeg: height } : step.pose;
}

export function HoleStage({
  heroPose,
  steps,
  initialHeight,
  drawing,
  hero,
  children,
}: {
  heroPose: HolePose;
  steps: StepPose[];
  initialHeight: number;
  /** The server-rendered still drawing: the fallback under the canvas. */
  drawing: ReactNode;
  /** The hero's content; the pointer orbits the camera over this box only. */
  hero: ReactNode;
  /** The explainer steps, each with `data-hole-step="<id>"`. */
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(HERO);
  const [height, setHeight] = useState(initialHeight);
  const [beaming, setBeaming] = useState<Beaming>("soft");
  const [shift, setShift] = useState<ColourShift>("soft");
  const [gravity, setGravity] = useState(true);
  const [hideDisk, setHideDisk] = useState(false);
  const [loopedOnly, setLoopedOnly] = useState(false);
  const [model, setModel] = useState<ModelStatus>("loading");
  const stateRef = useRef<StageTarget>({
    pose: heroPose,
    params: {},
    layout: "hero",
    band: null,
    interactive: true,
    version: 0,
  });

  // Which step is crossing the middle of the screen.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const marks = Array.from(root.querySelectorAll<HTMLElement>("[data-hole-step]"));
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.getAttribute("data-hole-step");
          if (id) setActive(id);
        }
      },
      { rootMargin: "-48% 0px -48% 0px" }
    );
    for (const mark of marks) io.observe(mark);
    return () => io.disconnect();
  }, []);

  // Aim the camera and set the switches: the canvas reads the ref every frame,
  // the event wakes a paused or still canvas. A step's own toggle applies only
  // while that step is in view; beaming and colour stay as the reader left them.
  useEffect(() => {
    const control = steps.find((s) => s.id === active)?.control;
    const params: LiveParams = {
      beam: BEAM_POWER[beaming],
      shift: SHIFT_POWER[shift],
      gravRedshift: gravity,
      disk: !(control === "hide-disk" && hideDisk),
      loopedOnly: control === "looped" && loopedOnly,
    };
    stateRef.current = {
      pose: poseFor(active, heroPose, steps, height),
      params,
      layout: active === HERO ? "hero" : "step",
      band: freeBand(rootRef.current, active),
      interactive: active === HERO,
      version: stateRef.current.version + 1,
    };
    window.dispatchEvent(new Event(STAGE_CHANGE_EVENT));
  }, [active, height, beaming, shift, gravity, hideDisk, loopedOnly, heroPose, steps]);

  const onStatus = useCallback((status: "live" | "failed") => setModel(status), []);

  const controls = useMemo<StageControls>(
    () => ({
      active,
      height,
      setHeight,
      beaming,
      setBeaming,
      shift,
      setShift,
      gravity,
      setGravity,
      hideDisk,
      setHideDisk,
      loopedOnly,
      setLoopedOnly,
      model,
    }),
    [active, height, beaming, shift, gravity, hideDisk, loopedOnly, model]
  );

  return (
    <StageContext.Provider value={controls}>
      <section ref={rootRef} className={styles.stage} data-step={active} aria-label="The black hole">
        <div className={styles.pin} aria-hidden="true">
          <div className={cn(styles.frame, model === "live" && styles.frameLive)}>
            <div className={styles.drawing}>{drawing}</div>
            <LazyHoleCanvas stateRef={stateRef} heroRef={heroRef} onStatus={onStatus} />
          </div>
          <div className={styles.scrim} />
        </div>
        <div ref={heroRef} className={styles.hero} data-hole-step={HERO}>
          {hero}
        </div>
        {children}
      </section>
    </StageContext.Provider>
  );
}
