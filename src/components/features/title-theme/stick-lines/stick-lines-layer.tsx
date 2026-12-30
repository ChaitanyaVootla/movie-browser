"use client";

import { useEffect, useRef } from "react";
import { runGround } from "../grave-earth/ground/own-gl";
import surface from "../kit/surface/surface.module.css";
import type { SkinParams } from "../skin-params";
import { stickLines } from "./stick";

/** How to Train Your Dragon: you draw in the dirt, and somebody draws with you. */
export default function StickLinesLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => (layer.current ? runGround(layer.current, stickLines) : undefined), []);
  return <div ref={layer} aria-hidden="true" className={surface.layer} />;
}
