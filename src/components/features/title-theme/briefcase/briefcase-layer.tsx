"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./briefcase.module.css";
import { parseBriefcaseParams } from "./params";
import { runBriefcase } from "./run-briefcase";

/** A big old leather case on a dark table in front of the two men. What is in it is never seen, only its light. */
export default function BriefcaseLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const { first, every, gold } = parseBriefcaseParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    return runBriefcase({ layer, params: { first, every, gold } });
  }, [first, every, gold]);

  return <div ref={layerRef} aria-hidden="true" className={styles.layer} data-briefcase="" />;
}
