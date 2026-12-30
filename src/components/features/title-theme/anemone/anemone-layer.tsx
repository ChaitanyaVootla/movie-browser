"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./anemone.module.css";
import { parseAnemoneParams } from "./params";
import { runAnemone } from "./run-anemone";

/**
 * The title as a game: a sea anemone grows on the reef of the still, and the young clownfish in it plays hide and seek. A click
 * sends him off to hide behind the picture's own corals and fish, or behind the letters; he peeps out further the longer you
 * look for him. Found, he loops for joy and hides again; after three finds the sun breaks through and he swims home round the
 * title and out through its O. The tentacles part under the hand. With reduced motion he sits at home and looks out.
 */
export default function AnemoneLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLCanvasElement>(null);
  const raysA = useRef<HTMLCanvasElement>(null);
  const raysB = useRef<HTMLCanvasElement>(null);
  const { size, tentacles, first } = parseAnemoneParams(params);
  useEffect(() => {
    if (!layer.current || !scene.current || !raysA.current || !raysB.current) return;
    return runAnemone({ layer: layer.current, scene: scene.current, rays: [raysA.current, raysB.current], params: { size, tentacles, first } });
  }, [size, tentacles, first]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-anemone="">
      <canvas ref={raysA} className={styles.rays} />
      <canvas ref={raysB} className={styles.rays} />
      <canvas ref={scene} className={styles.scene} />
    </div>
  );
}
