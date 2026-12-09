"use client";

import dynamic from "next/dynamic";
import type { SkinParams } from "../skin-params";
import { parseSnapParams } from "./params";
import styles from "./snap-dust.module.css";

const SnapDustCanvas = dynamic(() => import("./snap-dust-canvas"), {
  ssr: false,
  loading: () => null,
});

/**
 * Client-only, lazily loaded: the letter split, the flakes and the loop live in
 * their own chunk, never in a route's entry JS. Until it loads (and with
 * reduced motion) the hero's own logo image shows, untouched. Endgame alone
 * server-renders a tiny marker that holds the logo back for a moment, so the
 * page can open on the half-there logo (it lets go on its own after 3 s).
 */
export function LazySnapDust({ params }: { params?: SkinParams }) {
  const { variant } = parseSnapParams(params);
  return (
    <>
      {variant === "return" ? <div data-snap-hold="" aria-hidden="true" className={styles.hold} /> : null}
      <SnapDustCanvas params={params} />
    </>
  );
}
