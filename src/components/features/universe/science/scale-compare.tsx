"use client";

import { useState, type CSSProperties } from "react";
import {
  AU_KM,
  GARGANTUA_SUNS,
  horizonKm,
  horizonTideG,
  SPINS,
  SUN_RADIUS_KM,
} from "@/lib/interstellar/kerr";
import { cn } from "@/lib/utils";
import styles from "./science.module.css";

/**
 * How big a black hole is: three holes, each put where the Sun is, drawn to
 * scale against the planets' orbits. Choosing a hole zooms the same drawing
 * (one SVG group, a CSS transform). Every size is computed from the mass.
 */

/** Mean distances from the Sun, AU (NASA Planetary Fact Sheet). */
const ORBITS: { name: string; au: number }[] = [
  { name: "Mercury", au: 0.387 },
  { name: "Venus", au: 0.723 },
  { name: "Earth", au: 1 },
  { name: "Mars", au: 1.524 },
  { name: "Jupiter", au: 5.203 },
  { name: "Saturn", au: 9.537 },
  { name: "Uranus", au: 19.19 },
  { name: "Neptune", au: 30.07 },
];

interface Hole {
  id: string;
  name: string;
  text: string;
  /** Horizon radius, km. */
  km: number;
  /** Half the drawing's width at this zoom, AU. */
  half: number;
  /** Which orbits to name at this zoom. */
  named: string[];
  /** What the point in the middle is called at this zoom. */
  middle: string;
}

const HOLES: Hole[] = [
  {
    id: "sgr",
    name: "Sagittarius A*",
    text: "4 million Suns, at the centre of our galaxy. Its horizon would fit well inside Mercury's orbit.",
    km: horizonKm(4e6),
    half: 0.62,
    named: ["Mercury"],
    middle: "the Sun",
  },
  {
    id: "gargantua",
    name: "Gargantua",
    text: "100 million Suns, in the film. Its horizon would reach Earth's orbit.",
    km: horizonKm(GARGANTUA_SUNS, SPINS.gargantua),
    half: 2.6,
    named: ["Earth", "Mars"],
    middle: "the Sun",
  },
  {
    id: "m87",
    name: "M87*",
    text: "6.5 billion Suns, the first hole ever imaged. Its horizon is four times as far out as Neptune.",
    km: horizonKm(6.5e9),
    half: 215,
    named: [],
    middle: "the Sun and all eight planets, out to Neptune",
  },
];

const VIEW_W = 320;
const VIEW_H = 200;

function kmText(km: number): string {
  if (km >= 1e9) return `${(km / 1e9).toFixed(0)} billion km`;
  return `${Math.round(km / 1e6)} million km`;
}

/** A label's place on a circle of `au` at `deg`, as percentages of the figure. */
function at(au: number, deg: number, half: number): CSSProperties {
  const unit = VIEW_W / 2 / half;
  const rad = (deg * Math.PI) / 180;
  return {
    left: `${50 + ((au * unit * Math.cos(rad)) / VIEW_W) * 100}%`,
    top: `${50 - ((au * unit * Math.sin(rad)) / VIEW_H) * 100}%`,
  };
}

export function ScaleCompare() {
  const [id, setId] = useState("gargantua");
  const hole = HOLES.find((h) => h.id === id) ?? HOLES[1];
  if (!hole) return null;
  const unit = VIEW_W / 2 / hole.half;
  const holeAu = hole.km / AU_KM;
  // The Sun to scale, but never smaller than a visible point.
  const sunAu = Math.max(SUN_RADIUS_KM / AU_KM, 1.4 / unit);
  const big = horizonTideG(GARGANTUA_SUNS);
  const small = horizonTideG(10);

  return (
    <div className={styles.scaleGrid}>
      <div className={styles.scaleFigure}>
        <svg viewBox={`${-VIEW_W / 2} ${-VIEW_H / 2} ${VIEW_W} ${VIEW_H}`} aria-hidden="true" focusable="false">
          <g className={styles.scaleZoom} style={{ transform: `scale(${unit})` }}>
            <circle r={holeAu} className={styles.scaleHole} />
            {ORBITS.map((orbit) => (
              <circle key={orbit.name} r={orbit.au} className={styles.scaleOrbit} />
            ))}
            <circle r={sunAu} className={styles.scaleSun} />
          </g>
        </svg>
        <div className={styles.scaleLabels} key={hole.id}>
          <span className={styles.scaleLabel} data-kind="hole" style={at(holeAu, 90, hole.half)}>
            {hole.name}&apos;s horizon
          </span>
          {ORBITS.filter((orbit) => hole.named.includes(orbit.name)).map((orbit, index) => (
            <span key={orbit.name} className={styles.scaleLabel} style={at(orbit.au, index ? -40 : 215, hole.half)}>
              {orbit.name}&apos;s orbit
            </span>
          ))}
          <span className={styles.scaleLabel} style={{ left: "50%", top: hole.named.length ? "57%" : "70%" }}>
            {hole.middle}
          </span>
        </div>
      </div>

      <div className={styles.scaleText}>
        <div className={styles.scaleRows} role="group" aria-label="Choose a black hole">
          {HOLES.map((option) => (
            <button
              key={option.id}
              type="button"
              className={styles.scaleRow}
              aria-pressed={option.id === hole.id}
              onClick={() => setId(option.id)}
            >
              <span className="text-sm font-semibold">{option.name}</span>
              <span className={cn(styles.scaleValue, "tabular-nums")}>{kmText(option.km)}</span>
              <span className="col-span-2 text-xs leading-snug text-muted-foreground">{option.text}</span>
            </button>
          ))}
        </div>
        <p className="text-sm leading-relaxed text-foreground/85">
          Bigger is gentler. Crossing Gargantua&apos;s horizon feet first, the stretch along your body
          would be about{" "}
          <strong className="tabular-nums">{(big * 1e6).toFixed(1)} millionths</strong> of Earth&apos;s
          gravity. At a hole of ten Suns it would be about{" "}
          <strong className="tabular-nums">{Math.round(small / 1e6)} million</strong> times Earth&apos;s
          gravity.
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Horizon radius from the mass: 2GM/c² for the two real holes (their spin is left out), GM/c²
          for Gargantua, which spins near the maximum. The tide is a rough Newtonian figure for a body
          2 m long at the horizon of a hole that does not spin.
        </p>
      </div>
    </div>
  );
}
