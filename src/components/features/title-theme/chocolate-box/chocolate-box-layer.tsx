"use client";

import { useEffect, useRef } from "react";
import type { SkinParams } from "../skin-params";
import styles from "./chocolate-box.module.css";
import { parseChocolateBoxParams } from "./params";
import { runChocolateBox } from "./run-chocolate-box";

/** A box of chocolates, open on the bench beside you: take one, and see what is inside. */
export default function ChocolateBoxLayer({ params }: { params?: SkinParams }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const { first, every } = parseChocolateBoxParams(params);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    return runChocolateBox({ layer, params: { first, every } });
  }, [first, every]);

  return <div ref={layerRef} aria-hidden="true" className={styles.layer} data-chocolate-box="" />;
}
