"use client";

import { useEffect, useRef } from "react";
import { runOwn } from "../corn-rows/run-own";
import type { SkinParams } from "../skin-params";
import { Grove } from "./grove";
import { PEOPLE, PICTURE, placeMoss } from "./layout";
import { mossView, PROGRAMS } from "./view";
import styles from "./wet-moss.module.css";

/**
 * Twilight: the moss of the rocks they stand on grows on round the title, under an old bough in cold mist. It gives way under the
 * hand and runs with water; the bough lets go its rain; and once the sun comes through and every drop glitters.
 */
export default function WetMossLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!layer.current) return undefined;
    return runOwn(layer.current, styles.canvas, {
      id: "wet-moss",
      picture: PICTURE,
      people: PEOPLE,
      aside: [0.25, 8],
      alone: [0.4, 27, 38], // its own movement takes about 10 s, then at least 15 s of rest
      programs: PROGRAMS,
      place: placeMoss,
      play: (s, rng) => new Grove(s, rng),
      view: mossView,
      clickAt: (s) => (s.phone ? { x: s.width * 0.5, y: s.ink.top + s.ink.height + 24 } : { x: s.ink.left + s.ink.width * 0.96, y: s.ink.top + s.ink.height + 92 }),
    });
  }, []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
