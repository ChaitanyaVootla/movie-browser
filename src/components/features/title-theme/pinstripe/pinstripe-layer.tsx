"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import { parsePinstripeParams } from "./params";
import styles from "./pinstripe.module.css";
import { runPinstripe } from "./run-pinstripe";

/**
 * The front of a suit in the making, seen so near that every yarn counts: charcoal pinstripe with a peaked lapel, white
 * basting, a gold needle, the title sewn on it in silk. A drag draws a chalk line and the needle sews it at once. A click
 * pulls the thread tight, the second rips the seam out, the third shows what such a suit is for: it stops a shot. One
 * still with reduced motion. In development `?pinstripe=off` hides it.
 */
export default function PinstripeLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { every, stripe } = parsePinstripeParams(params);
  useEffect(() => {
    if (!layer.current || devQuery()?.get("pinstripe") === "off") return;
    return runPinstripe(layer.current, styles.cloth, { every, stripe });
  }, [every, stripe]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-pinstripe="" />;
}
