"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { runOwn } from "../corn-rows/run-own";
import styles from "./data-rot.module.css";
import { PEOPLE, PICTURE, placeRot } from "./layout";
import { Rot } from "./rot";
import { PROGRAMS, rotView } from "./view";

/**
 * Mr. Robot: the picture fails as his mind does. The black of his hoodie runs out of him like a damaged video, behind the title; the hand
 * drags the blocks like wet paint, and it mends itself, wrong at first. He himself stays whole.
 */
export default function DataRotLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!layer.current) return undefined;
    return runOwn(layer.current, styles.canvas, {
      id: "data-rot",
      picture: PICTURE,
      people: PEOPLE,
      aside: [0.3, -48],
      alone: [0.4, 21, 32], // its own movement takes about 6 s, then at least 15 s of rest
      programs: PROGRAMS,
      place: placeRot,
      play: (s, rng) => new Rot(s, rng),
      view: rotView,
      clickAt: (s) => ({ x: s.ink.left + s.ink.width * 0.8, y: s.dark - 34 }),
    });
  }, []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
