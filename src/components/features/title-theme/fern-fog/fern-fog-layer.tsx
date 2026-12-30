"use client";

import { useEffect, useRef } from "react";
import { runOwn } from "../corn-rows/run-own";
import type { SkinParams } from "../skin-params";
import styles from "./fern-fog.module.css";
import { PEOPLE, PICTURE, placeWood } from "./layout";
import { PROGRAMS, woodView } from "./view";
import { Wood } from "./wood";

/**
 * Return of the Jedi: the giant forest of its moon goes on out of the still, round the title. The hand parts the mist and bends the
 * ferns; a gust lets needles fall and the sun in; and twice something very fast tears through between the trunks, only light and wind.
 */
export default function FernFogLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!layer.current) return undefined;
    return runOwn(layer.current, styles.canvas, {
      id: "fern-fog",
      picture: PICTURE,
      people: PEOPLE,
      aside: [0.04, 40],
      alone: [0.4, 28, 40], // its own movement takes about 11 s, then at least 15 s of rest
      programs: PROGRAMS,
      place: placeWood,
      play: (s, rng) => new Wood(s, rng),
      view: woodView,
      clickAt: (s) => (s.phone ? { x: s.width * 0.5, y: s.ink.top + s.ink.height + 30 } : { x: s.join * 0.62, y: s.height * 0.72 }),
    });
  }, []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
