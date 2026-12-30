"use client";

import { useEffect, useRef } from "react";
import { runGround } from "../grave-earth/ground/own-gl";
import surface from "../kit/surface/surface.module.css";
import type { SkinParams } from "../skin-params";
import { livingSand } from "./sand";

/** Spider-Man 3: the title is sand; it falls to grains and builds itself again. */
export default function LivingSandLayer(_props: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => (layer.current ? runGround(layer.current, livingSand) : undefined), []);
  return <div ref={layer} aria-hidden="true" className={surface.layer} />;
}
