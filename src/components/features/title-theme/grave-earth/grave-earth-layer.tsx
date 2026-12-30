"use client";

import { useEffect, useRef } from "react";
import surface from "../kit/surface/surface.module.css";
import type { SkinParams } from "../skin-params";
import { graveEarth } from "./earth";
import { runGround } from "./ground/own-gl";

/** Kill Bill: Vol. 2: the title is buried in dry earth, and somebody knocks from inside. */
export default function GraveEarthLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => (layer.current ? runGround(layer.current, graveEarth) : undefined), []);
  return <div ref={layer} aria-hidden="true" className={surface.layer} />;
}
