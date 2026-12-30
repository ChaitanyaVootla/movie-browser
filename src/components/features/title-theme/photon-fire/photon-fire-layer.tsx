"use client";

import { useEffect, useRef } from "react";
import { runOwn } from "../corn-rows/run-own";
import type { SkinParams } from "../skin-params";
import { PEOPLE, PICTURE, placePhoton } from "./layout";
import { Photon } from "./photon";
import styles from "./photon-fire.module.css";
import { photonView, PROGRAMS } from "./view";

/**
 * Captain Marvel: the light that burns in her hair in the still streams on over the dark side, thread by thread. The hand
 * pulls a tail of it behind it, a click throws a bolt; the third gathers all of it into a star behind the title.
 */
export default function PhotonFireLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!layer.current) return undefined;
    return runOwn(layer.current, styles.canvas, {
      id: "photon-fire",
      picture: PICTURE,
      people: PEOPLE,
      aside: [0.31, -170],
      alone: [0.4, 23, 34], // its own movement takes about 7 s, then at least 15 s of rest
      programs: PROGRAMS,
      place: placePhoton,
      play: (s, rng) => new Photon(s, rng),
      view: photonView,
      clickAt: (s) => (s.phone ? { x: s.width * 0.5, y: s.ink.top - 14 } : { x: s.ink.left + s.ink.width * 0.75, y: s.ink.top - 40 }),
    });
  }, []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
