"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { INSTANT_PHOTOS } from "./instant-photos";
import { runOwnSurface } from "./own-surface";
import styles from "./own-surface.module.css";

/** Memento: a cold motel wall with flash pictures that fade backwards and come back slightly different. */
export default function InstantPhotosLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => (layer.current ? runOwnSurface(layer.current, styles.canvas, INSTANT_PHOTOS) : undefined), []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
