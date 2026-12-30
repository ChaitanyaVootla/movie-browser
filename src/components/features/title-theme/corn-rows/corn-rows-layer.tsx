"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./corn-rows.module.css";
import { Field } from "./field";
import { PEOPLE, PICTURE, placeCorn } from "./layout";
import { runOwn } from "./run-own";
import { cornView, PROGRAMS } from "./view";

/**
 * A Quiet Place: the dark field of the poster grows on as tall corn. Slow hands only stir a leaf; loud ones are heard, and
 * something runs through the corn to where they are, stops, and listens. One never sees what it is.
 */
export default function CornRowsLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!layer.current) return undefined;
    return runOwn(layer.current, styles.canvas, {
      id: "corn-rows",
      picture: PICTURE,
      people: PEOPLE,
      aside: [0.33, 4],
      alone: [0.4, 21, 32], // its own movement takes about 5 s, then at least 15 s of rest
      programs: PROGRAMS,
      place: placeCorn,
      play: (s, rng) => new Field(s, rng),
      view: cornView,
      clickAt: (s) => (s.phone ? { x: s.width * 0.5, y: s.ink.top + s.ink.height + 40 } : { x: s.ink.left + s.ink.width * 0.93, y: s.ink.top + s.ink.height + 80 }),
    });
  }, []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
