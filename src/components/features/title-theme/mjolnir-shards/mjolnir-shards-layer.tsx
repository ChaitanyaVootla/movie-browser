"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./mjolnir-shards.module.css";
import { parseShardsParams } from "./params";
import { runMjolnirShards } from "./run-mjolnir-shards";

/**
 * Thor: Ragnarok. The hammer Hela broke, hanging in pieces beside the title: seven chunks of the
 * head, the snapped handle, splinters, and now and then a thin arc between two of them. The pieces
 * drift from a pointer; a click calls lightning down, which drags them together until, for a
 * breath, it is whole. Then it fails and they drift out again. With reduced motion it hangs still.
 */
export default function MjolnirShardsLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const hang = useRef<HTMLDivElement>(null);
  const metal = useRef<HTMLCanvasElement>(null);
  const arcs = useRef<HTMLCanvasElement>(null);
  const { size, every } = parseShardsParams(params);
  useEffect(() => {
    if (!layer.current || !hang.current || !metal.current || !arcs.current) return;
    return runMjolnirShards({ layer: layer.current, hang: hang.current, metal: metal.current, arcs: arcs.current, params: { size, every } });
  }, [size, every]);
  return (
    <div ref={layer} aria-hidden="true" className={styles.layer} data-mjolnir-shards="">
      <div ref={hang} className={styles.hang}>
        <canvas ref={metal} className={styles.metal} />
        <canvas ref={arcs} className={styles.arcs} />
      </div>
    </div>
  );
}
