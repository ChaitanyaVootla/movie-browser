"use client";

import { useEffect, useRef } from "react";
import styles from "../kit/surface/surface.module.css";
import { runWideLand, type WideLandSpec } from "./wide-land";

/** The still's own place goes on between a prop and the picture on wide pages. `spec` must be a constant of its module. */
export function WideLand({ spec }: { spec: WideLandSpec }) {
  const here = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const section = here.current?.closest("section");
    return section ? runWideLand(section, styles.canvas, spec) : undefined;
  }, [spec]);
  return <span ref={here} hidden />;
}
