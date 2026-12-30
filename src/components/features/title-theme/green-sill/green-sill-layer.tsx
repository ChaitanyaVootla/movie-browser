"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./green-sill.module.css";
import { runGreenSill } from "./run-green-sill";

/**
 * Léon: his plant on the window sill. The evening light of the street comes through its leaves and throws window and
 * shadows on the wall with the title. The hand turns the pot and the leaves come back to the light by themselves.
 */
export default function GreenSillLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => (layer.current ? runGreenSill(layer.current, styles.canvas) : undefined), []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
