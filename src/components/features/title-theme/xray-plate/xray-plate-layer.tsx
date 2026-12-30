"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { runXrayPlate } from "./run-xray-plate";
import styles from "./xray-plate.module.css";

/**
 * House: he stands before the light boxes with the films of the day. The title is part of the big one, as white as bone.
 * The hand slides the films over each other and leaves contrast medium in the vessels.
 */
export default function XrayPlateLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => (layer.current ? runXrayPlate(layer.current, styles.canvas) : undefined), []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
