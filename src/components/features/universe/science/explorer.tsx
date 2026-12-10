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
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { SpinMode } from "@/lib/interstellar/kerr";
import { formatFactor, formatSpan } from "@/lib/interstellar/time-dilation";
import { cn } from "@/lib/utils";
import { HOLE_CHANGE_EVENT, type HoleTarget } from "./hole-canvas";
import {
  ARC_RS,
  DISK_IN_RS,
  DISK_OUT_RS,
  EINSTEIN_RS,
  MARKINGS,
  orbitAt,
  SHADOW_RS,
  spinShapes,
  stagePlace,
  type MarkingId,
  type StagePlace,
} from "./markings";
import styles from "./science.module.css";

/**
 * Section 1 of the science page: the live black hole as a labelled diagram.
 *
 * - Seven markings sit on the model as buttons (DOM), placed with CSS from the
 *   same three numbers the canvas draws with (`stagePlace`: the hole's centre
 *   and its scale). Pointing at one, or tapping it, draws its outline over the
 *   model (one SVG) and shows its card in the readout beside or under the model,
 *   never over it.
 * - Three controls change something you can see: the hole's spin (lines over
 *   the model: the live picture itself does not spin), the light (as filmed, or
 *   with the Doppler and gravity shifts a real disk has: renderer uniforms), and
 *   the orbit (a planet slides along the disk; its clock rate is computed).
 * - Every card and every control's sentence is in the server HTML. The canvas
 *   is one lazy WebGL chunk; without WebGL2 the drawing stays and the markings
 *   and the spin and orbit controls still work.
 */

const LazyHoleCanvas = dynamic(() => import("./hole-canvas"), { ssr: false, loading: () => null });

export interface MarkingCopy {
  id: string;
  heading: string;
  /** The one sentence. */
  body: string;
  /** The figure line under it. */
  note?: string;
}

type Light = "film" | "real";
type ModelStatus = "loading" | "live" | "failed";

const SPIN_OPTIONS: { value: SpinMode; label: string; hint: string }[] = [
  { value: "none", label: "None", hint: "the live model" },
  { value: "film", label: "0.6", hint: "film's images" },
  { value: "gargantua", label: "Near max", hint: "Gargantua" },
];

const LIGHT_OPTIONS: { value: Light; label: string; hint: string }[] = [
  { value: "film", label: "As filmed", hint: "no shifts" },
  { value: "real", label: "As it would look", hint: "Doppler and gravity" },
];

const isMarkingId = (id: string): id is MarkingId => MARKINGS.some((m) => m.id === id);

function horizonsText(value: number): string {
  if (value - 1 < 0.01) return value.toFixed(5);
  return value.toFixed(value < 10 ? 2 : 1);
}

function rs(value: number): string {
  return value >= 0.995 && value < 1.005 ? "1" : value.toFixed(2).replace(/0$/, "");
}

export function Explorer({
  markings,
  heading,
  foot,
  drawing,
}: {
  /** The seven cards, in reading order. */
  markings: MarkingCopy[];
  /** The page's h1 block (server HTML). */
  heading: ReactNode;
  /** The line under the model on wide screens (server HTML). */
  foot: ReactNode;
  /** The server-rendered still drawing: the fallback under the canvas. */
  drawing: ReactNode;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<StagePlace | null>(null);
  const [pinned, setPinned] = useState<string>(markings[0]?.id ?? "shadow");
  const [hover, setHover] = useState<string | null>(null);
  const [spin, setSpin] = useState<SpinMode>("none");
  const [light, setLight] = useState<Light>("film");
  const [orbitT, setOrbitT] = useState(0);
  const [model, setModel] = useState<ModelStatus>("loading");
  const targetRef = useRef<HoleTarget>({ cx: 0, cy: 0, k: 0, params: {}, version: 0 });
  const spinName = useId();
  const lightName = useId();
  const orbitId = useId();

  const active = hover ?? pinned;
  const shapes = useMemo(() => spinShapes(spin), [spin]);
  const orbit = useMemo(() => orbitAt(orbitT, spin), [orbitT, spin]);

  // Where the hole sits: from the stage box's size (the observer hands it over,
  // nothing is measured), the same numbers for the canvas and the markings.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const ro = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (box && box.width > 0 && box.height > 0) setPlace(stagePlace(box.width, box.height));
    });
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  // Tell the canvas: the place and the light. It reads the ref when it draws;
  // the event wakes it when it is paused or still.
  useEffect(() => {
    if (!place) return;
    targetRef.current = {
      ...place,
      params: {
        rIn: DISK_IN_RS,
        rOut: DISK_OUT_RS,
        beam: light === "real" ? 3 : 0,
        shift: light === "real" ? 1 : 0,
        gravRedshift: light === "real",
      },
      version: targetRef.current.version + 1,
    };
    window.dispatchEvent(new Event(HOLE_CHANGE_EVENT));
  }, [place, light]);

  const onStatus = useCallback((status: "live" | "failed") => setModel(status), []);

  const index = Math.max(0, markings.findIndex((m) => m.id === pinned));
  const step = (by: number) => {
    const next = markings[(index + by + markings.length) % markings.length];
    if (next) {
      setHover(null);
      setPinned(next.id);
    }
  };

  const stageVars = place
    ? ({ "--cx": `${place.cx}px`, "--cy": `${place.cy}px`, "--k": `${place.k}px` } as CSSProperties)
    : undefined;
  const failed = model === "failed";
  const diskEdge = MARKINGS.find((m) => m.id === "disk")?.x ?? -3.6;
  const millerDot = MARKINGS.find((m) => m.id === "miller");

  return (
    <section
      className={styles.explorer}
      aria-labelledby="science-heading"
      data-model={model}
      data-light={light}
    >
      <div className={styles.head}>{heading}</div>

      <div className={styles.sticky}>
        <div
          ref={stageRef}
          className={cn(styles.stage, model === "live" && styles.stageLive)}
          style={stageVars}
          data-placed={place ? "" : undefined}
        >
          <div className={styles.drawing} aria-hidden="true">
            {drawing}
          </div>
          <LazyHoleCanvas targetRef={targetRef} onStatus={onStatus} />

          {place && (
            <svg className={styles.overlay} aria-hidden="true" focusable="false">
              <g transform={`translate(${place.cx} ${place.cy}) scale(${place.k} ${-place.k})`}>
                {/* Spin: where a spinning hole's shadow would be. */}
                {spin !== "none" && <path d={shapes.shadow} className={styles.lineSpin} />}

                {active === "shadow" && (
                  <>
                    <circle r={SHADOW_RS} className={styles.lineSeen} />
                    <circle r={1.5} className={styles.lineTrue} />
                  </>
                )}
                {active === "horizon" && <circle r={shapes.horizon} className={styles.lineTrueFill} />}
                {active === "disk" && (
                  <>
                    <path
                      d={`M${-DISK_OUT_RS - 0.1} -0.75 V-1.05 H${diskEdge} V-0.75 M${-diskEdge} -0.75 V-1.05 H${DISK_OUT_RS + 0.1} V-0.75`}
                      className={styles.lineSeen}
                    />
                    <path d={`M${diskEdge} 0.5 V-0.5 M${-diskEdge} 0.5 V-0.5`} className={styles.lineSeenBold} />
                  </>
                )}
                {active === "arc" && (
                  <path
                    d={`M${-(ARC_RS + 0.5) * 0.94} ${(ARC_RS + 0.5) * 0.34} A${ARC_RS + 0.5} ${ARC_RS + 0.5} 0 0 0 ${(ARC_RS + 0.5) * 0.94} ${(ARC_RS + 0.5) * 0.34}`}
                    className={styles.lineSeenBold}
                  />
                )}
                {active === "ring" && <circle r={EINSTEIN_RS} className={styles.lineSeen} />}
                {active === "ergosphere" && (
                  <>
                    {shapes.ergosphere && <path d={shapes.ergosphere} className={styles.lineTrueFill} />}
                    <circle r={shapes.horizon} className={styles.lineTrue} />
                  </>
                )}

                {/* The planet on its orbit, and the line from its dot. */}
                {millerDot && active === "miller" && (
                  <path
                    d={`M${millerDot.x} ${millerDot.y} L${orbit.x} 0`}
                    className={cn(styles.linePlanet, styles.linePlanetOn)}
                  />
                )}
                {active === "miller" && (
                  <circle cx={orbit.x} cy={0} r={0.26} className={cn(styles.planet, styles.planetOn)} />
                )}
              </g>
            </svg>
          )}

          {MARKINGS.map((marking) => (
            <button
              key={marking.id}
              type="button"
              className={styles.marker}
              data-side={marking.side}
              data-marking={marking.id}
              aria-pressed={active === marking.id}
              style={{ "--mx": marking.x, "--my": marking.y } as CSSProperties}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setHover(marking.id);
              }}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setPinned(marking.id)}
              onClick={() => {
                setHover(null);
                setPinned(marking.id);
              }}
            >
              <span className={styles.markerDot} aria-hidden="true" />
              <span className={styles.markerLabel}>{marking.label}</span>
            </button>
          ))}
          <p className={styles.key}>
            <span className={styles.keySeen} aria-hidden="true" /> as it looks
            <span className={styles.keyTrue} aria-hidden="true" /> true size
          </p>
        </div>

        <div className={styles.readout}>
          <div className={styles.readoutCards} aria-live="polite">
            {markings.map((marking) => (
              <article key={marking.id} hidden={marking.id !== active} className={styles.card}>
                <h2 className={styles.cardTitle}>{marking.heading}</h2>
                <p className={styles.cardBody}>{marking.body}</p>
                {marking.note && <p className={styles.cardNote}>{marking.note}</p>}
                {marking.id === "ergosphere" && spin === "none" && (
                  <button type="button" className={styles.chip} onClick={() => setSpin("gargantua")}>
                    Spin the hole to see it
                  </button>
                )}
              </article>
            ))}
          </div>
          <div className={styles.readoutNav}>
            <button type="button" className={styles.navButton} onClick={() => step(-1)} aria-label="Previous marking">
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="text-xs tabular-nums text-muted-foreground">
              {index + 1} of {markings.length}
            </span>
            <button type="button" className={styles.navButton} onClick={() => step(1)} aria-label="Next marking">
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className={styles.controls}>
        <fieldset className={styles.control}>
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
                    if (isMarkingId(pinned) && pinned !== "miller" && pinned !== "horizon") setPinned("ergosphere");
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
            Spin drags light round, so the shadow flattens on the side turning toward you (the dashed
            blue line; the live picture stays unspun). r is the horizon&apos;s radius with no spin.
          </p>
        </fieldset>

        <fieldset className={styles.control} disabled={failed}>
          <legend className={styles.controlTitle}>Light</legend>
          <div className={styles.segments} data-count="2">
            {LIGHT_OPTIONS.map((option) => (
              <label key={option.value} className={styles.segment}>
                <input
                  type="radio"
                  name={lightName}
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
          <p className={styles.controlText}>
            Gas on the left comes at you at about half the speed of light: really brighter and
            bluer there, dimmer and redder on the right. The film left that out as too confusing.
          </p>
          {failed && (
            <p className="text-xs text-muted-foreground" data-no-model="">
              The live model needs WebGL2. The drawing shows the film&apos;s version.
            </p>
          )}
        </fieldset>

        <div className={styles.control}>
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
