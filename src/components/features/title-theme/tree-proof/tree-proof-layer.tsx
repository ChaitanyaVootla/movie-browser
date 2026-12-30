"use client";

import { useEffect, useRef } from "react";
import { runOwnSurface } from "../instant-photos/own-surface";
import styles from "../instant-photos/own-surface.module.css";
import type { SkinParams } from "../skin-params";
import { TREE_PROOF } from "./tree-proof";

/** Good Will Hunting: his blackboard goes on, and trees of points and lines draw themselves round the title. */
export default function TreeProofLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => (layer.current ? runOwnSurface(layer.current, styles.canvas, TREE_PROOF) : undefined), []);
  return <div ref={layer} aria-hidden="true" className={styles.layer} />;
}
