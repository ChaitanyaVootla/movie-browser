"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import { parseStudioLightParams } from "./params";
import { runStudioLight, type StudioLightParts } from "./run-studio-light";
import styles from "./studio-light.module.css";

/**
 * The Truman Show. A stage lantern from the studio's sky hangs beside the title, a
 * card tag on it. It turns to look at a pointer that comes near; a click switches it
 * on and the beam follows the pointer through the dust. The click after that, its
 * cable lets go: it falls, smashes, and a new one is winched down. A shower one
 * person wide falls only on the pointer. With reduced motion the lamp hangs lit.
 */
export default function StudioLightLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { size, hold } = parseStudioLightParams(params);
  useEffect(() => {
    const el = layer.current;
    if (!el) return;
    const canvas = (name: string) => el.querySelector<HTMLCanvasElement>(`canvas[data-part="${name}"]`);
    const box = (name: string) => el.querySelector<HTMLDivElement>(`div[data-part="${name}"]`);
    const parts = { rig: box("rig"), pipe: box("pipe"), load: box("load"), body: canvas("body"), tag: canvas("tag"), beam: canvas("beam"), flare: canvas("flare"), motes: canvas("motes"), burst: canvas("burst"), rain: canvas("rain") };
    if (!complete(parts)) return;
    return runStudioLight({ layer: el, ...parts, params: { size, hold } });
  }, [size, hold]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-studio-light="">
      <canvas data-part="rain" className={styles.part} />
      <canvas data-part="motes" className={styles.part} />
      <div data-part="rig" className={styles.rig}>
        <canvas data-part="beam" className={styles.glow} />
        <div data-part="pipe" className={styles.pipe} />
        <div data-part="load" className={styles.load}>
          <canvas data-part="body" className={styles.part} />
          <canvas data-part="tag" className={styles.tag} />
        </div>
        <canvas data-part="flare" className={styles.glow} />
      </div>
      <canvas data-part="burst" className={styles.part} />
    </div>
  );
}
type Elements = Omit<StudioLightParts, "layer" | "params">;
const complete = (parts: { [K in keyof Elements]: Elements[K] | null }): parts is Elements => Object.values(parts).every((el) => el !== null);
