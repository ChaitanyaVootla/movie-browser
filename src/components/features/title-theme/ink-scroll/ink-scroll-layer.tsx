"use client";

import { useEffect, useRef } from "react";
import { clamp } from "../kit/geometry";
import type { WideLandSpec } from "../night-shutters/wide-land";
import { WideLand } from "../night-shutters/wide-land-layer";
import type { SkinParams } from "../skin-params";
import styles from "./ink-scroll.module.css";
import { PICTURE } from "./layout";
import { runInkScroll } from "./run-ink-scroll";

/** The orange wall behind the three goes on to the roll. The first of them begins at 0.3 of the still. */
const WALL: WideLandSpec = { picture: PICTURE, end: ({ logo }) => logo.left + 1.62 * logo.width + clamp(logo.height * 0.16, 24, 42), piece: [0, 0.27], melt: 0.45, dim: 0.62, soft: 5, under: 260 };

/**
 * Naruto: the title stands on a paper scroll that lies unrolled across the dark side, with brush signs of our
 * own invention. Ink runs from the hand and the paper drinks it, the roll can be pulled, a click writes a great
 * sign or stamps a seal, and the third makes it all vanish in white smoke and come back new.
 */
export default function InkScrollLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => (layer.current ? runInkScroll(layer.current, { paper: styles.paper, smoke: styles.smoke }) : undefined), []);
  return (
    <>
      <WideLand spec={WALL} />
      <div ref={layer} aria-hidden="true" className={styles.layer} />
    </>
  );
}
