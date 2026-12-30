"use client";

import { useEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import type { SkinParams } from "../skin-params";
import { RED_BLADE } from "./red-blade";
import styles from "./red-blade.module.css";
import { saber } from "./saber";

/** A long hilt of our own with a red blade at both ends, hanging over the title before the picture's steel wall. */
export default function RedBladeLayer(_props: { params?: SkinParams }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const section = canvas.current?.closest("section");
    return canvas.current && section ? saber.mount(canvas.current, section) : undefined;
  }, []);
  return (
    <>
      <div aria-hidden="true" className={styles.layer}>
        <canvas ref={canvas} />
      </div>
      <SurfaceLayer spec={RED_BLADE} />
    </>
  );
}
