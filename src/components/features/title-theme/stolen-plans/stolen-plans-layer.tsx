"use client";

import { useEffect, useRef } from "react";
import { runOwn } from "../corn-rows/run-own";
import type { SkinParams } from "../skin-params";
import { PEOPLE, PICTURE, placePlans } from "./layout";
import { Plans } from "./plans";
import styles from "./stolen-plans.module.css";
import { plansView, PROGRAMS } from "./view";

/**
 * Rogue One: the plans they die for stand as light in the dark beside the title, and shine on the three faces of the still.
 * Turn it, pull its shells apart, go deeper; the third click finds the one line that leads to the core.
 */
export default function StolenPlansLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!layer.current) return undefined;
    return runOwn(layer.current, styles.canvas, {
      id: "stolen-plans",
      picture: PICTURE,
      people: PEOPLE,
      aside: [0.5, -60],
      alone: [0.4, 23, 34], // its own movement takes about 6 s, then at least 15 s of rest
      programs: PROGRAMS,
      place: placePlans,
      play: (s, rng) => new Plans(s, rng),
      view: plansView,
      clickAt: (s) => ({ x: s.cx, y: s.cy }),
    });
  }, []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
