"use client";

import { useEffect, useRef } from "react";
import { runOwn } from "../corn-rows/run-own";
import type { SkinParams } from "../skin-params";
import { Floor } from "./floor";
import styles from "./hatch-light.module.css";
import { PEOPLE, PICTURE, placeHatch } from "./layout";
import { hatchView, PROGRAMS } from "./view";

/**
 * Lost: the black ground before them is jungle floor, and in it lies a round old steel lid with a thick pane, half under earth. The
 * hand clears it and knocks, something knocks back; and once, far below, a light goes on and stands up through the mist.
 */
export default function HatchLightLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!layer.current) return undefined;
    return runOwn(layer.current, styles.canvas, {
      id: "hatch-light",
      picture: PICTURE,
      people: PEOPLE,
      alone: [0.4, 21, 32],
      programs: PROGRAMS,
      place: placeHatch,
      play: (s, rng) => new Floor(s, rng),
      view: hatchView,
      clickAt: (s) => (s.phone ? { x: s.width * 0.5, y: s.ink.top + s.ink.height + 6 } : { x: s.lid.x + s.lid.r * 0.1, y: s.lid.y }),
    });
  }, []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
