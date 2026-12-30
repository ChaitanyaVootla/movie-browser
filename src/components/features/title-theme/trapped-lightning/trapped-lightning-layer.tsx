"use client";

import { useLayoutEffect, useRef } from "react";
import { stepAside } from "../cave-drip/step-aside";
import { SurfaceLayer } from "../kit/surface";
import { heroContent } from "../kit/surface/measure";
import type { WideLandSpec } from "../night-shutters/wide-land";
import { WideLand } from "../night-shutters/wide-land-layer";
import { FIGURES, PICTURE, TRAPPED_LIGHTNING, WOMAN } from "./trapped-lightning";
import styles from "./trapped-lightning.module.css";

/** The storm behind the block goes on to the still's own: clouds and bolts from right of the people. */
const STORM: WideLandSpec = { picture: PICTURE, end: ({ logo }) => logo.left + logo.width + 220, piece: [0.74, 0.985], melt: 0.55, dim: 0.3, soft: 7, under: 170 };

/** The Amazing Spider-Man 2: the title in a thick block of clear acrylic, with trapped lightning. */
export default function TrappedLightningLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero and draws.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    if (!section) return undefined;
    const canvas = document.createElement("canvas");
    canvas.className = styles.figures;
    canvas.setAttribute(FIGURES, "");
    canvas.setAttribute("aria-hidden", "true");
    heroContent(section)?.append(canvas);
    // On a narrow screen the block would stand before the people.
    const back = stepAside(section, PICTURE, WOMAN, 62);
    return () => {
      canvas.remove();
      back();
    };
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <WideLand spec={STORM} />
      <SurfaceLayer spec={TRAPPED_LIGHTNING} />
    </>
  );
}
