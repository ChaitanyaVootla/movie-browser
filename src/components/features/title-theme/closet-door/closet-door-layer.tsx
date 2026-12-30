"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./closet-door.module.css";
import { parseClosetDoorParams } from "./params";
import { runClosetDoor } from "./run-closet-door";

/**
 * Monsters, Inc. The little girl's white closet door, pink flowers painted over it,
 * hangs from the factory's overhead rail beside the title. A pointer near by and it
 * opens a shy crack; a click and the red lamp stutters on, it swings wide on a warm
 * bedroom, slams, and the rail carries it off and brings it back. With reduced motion it hangs ajar.
 */
export default function ClosetDoorLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { size } = parseClosetDoorParams(params);
  useEffect(() => {
    const root = layer.current;
    if (!root) return;
    const part = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-part="${name}"]`);
    const [spill, rail, car, chain, door, dust] = ["spill", "rail", "car", "chain", "door", "dust"].map((n) => part<HTMLCanvasElement>(n));
    const [hoist, ride, sway, lift, lamp] = ["hoist", "ride", "sway", "lift", "lamp"].map((n) => part<HTMLElement>(n));
    if (!spill || !rail || !car || !hoist || !chain || !door || !dust || !ride || !sway || !lift || !lamp) return;
    return runClosetDoor({ layer: root, spill, rail, hoist, car, ride, sway, lift, chain, door, lamp, dust, params: { size } });
  }, [size]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-closet-door="">
      <canvas data-part="spill" className={styles.spill} />
      <canvas data-part="rail" className={styles.part} />
      <div className={styles.hang} data-part="hoist">
        <div data-part="ride" className={styles.car}>
          <div data-part="sway" className={styles.sway}>
            <div data-part="lift" className={styles.car}>
              <canvas data-part="chain" className={styles.part} />
              <canvas data-part="door" className={styles.part} />
              <div data-part="lamp" className={styles.lamp} />
            </div>
          </div>
        </div>
      </div>
      <canvas data-part="car" className={styles.car} />
      <canvas data-part="dust" className={styles.part} />
    </div>
  );
}
