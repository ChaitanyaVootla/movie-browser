"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseScholarRockParams } from "./params";
import { runScholarRock } from "./run-scholar-rock";
import styles from "./scholar-rock.module.css";

/**
 * Parasite. The scholar's rock the boy holds in the still, on its carved stand beside the
 * title and in the same sun: only its light follows the pointer. A click brings the flood: brown water
 * comes up around the stand, and the rock, which cannot, floats and knocks about; then
 * the street drains and there is a tide line that slowly goes.
 * With reduced motion it just sits there.
 */
export default function ScholarRockLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const { size, flood } = parseScholarRockParams(params);
  useEffect(() => {
    if (!layer.current || !view.current) return;
    return runScholarRock({ layer: layer.current, view: view.current, params: { size, flood } });
  }, [size, flood]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-scholar-rock="">
      <canvas ref={view} className={styles.view} />
    </div>
  );
}
