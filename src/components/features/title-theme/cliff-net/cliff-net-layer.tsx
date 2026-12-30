"use client";

import { useEffect, useRef } from "react";
import { runMesh } from "../kit/mesh/run-mesh";
import { stepAside } from "../cave-drip/step-aside";
import { heroOf } from "../kit/hero-dom";
import styles from "../kit/surface/surface.module.css";
import type { SkinParams } from "../skin-params";
import { CLIFF_NET } from "./cliff-net";

/** Hacksaw Ridge: the wet net on the cliff, the title on its rungs, and one single rope from above. */
export default function CliffNetLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const hero = layer.current && heroOf(layer.current)?.section;
    if (!layer.current || !hero) return undefined;
    // Before the runner: it measures the still where it is then.
    const back = stepAside(hero, CLIFF_NET.picture, 0.45, 6);
    const stop = runMesh(layer.current, CLIFF_NET);
    return () => {
      stop();
      back();
    };
  }, []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
