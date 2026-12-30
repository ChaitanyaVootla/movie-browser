"use client";

import { useEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { clamp } from "../kit/geometry";
import type { WideLandSpec } from "../night-shutters/wide-land";
import { WideLand } from "../night-shutters/wide-land-layer";
import type { SkinParams } from "../skin-params";
import { HOVER, ONE_FLAME } from "./one-flame";

/** The dark curtains of his room go on to the candle. He begins at 0.315 of the still. */
const ROOM: WideLandSpec = { picture: ONE_FLAME.picture, end: ({ logo, height }) => logo.left + logo.width + 190 * clamp(height / 540, 0.85, 1.35), piece: [0, 0.27], melt: 0.45, dim: 0.5, soft: 5, under: 110 };

/** Schindler's List: one candle, the only colour in the room. */
export default function OneFlameLayer(_props: { params?: SkinParams }) {
  const mark = useRef<HTMLSpanElement>(null);
  // A hand that only goes by moves the air too; the surface reports strokes and clicks, not that.
  useEffect(() => {
    let last = { x: 0, y: 0, t: 0 };
    const move = (e: PointerEvent) => {
      const r = mark.current?.getBoundingClientRect();
      if (!r || e.pointerType === "touch") return;
      const [x, y] = [e.clientX - r.left, e.clientY - r.top];
      const dt = (e.timeStamp - last.t) / 1000;
      if (dt < 0.004) return;
      // After a pause the way since then says nothing about the speed.
      const fresh = dt < 0.12;
      const [vx, vy] = fresh ? [(x - last.x) / dt, (y - last.y) / dt] : [0, 0];
      last = { x, y, t: e.timeStamp };
      Object.assign(HOVER, { x, y, vx, speed: Math.hypot(vx, vy), moves: HOVER.moves + 1 });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);
  return (
    <>
      <span ref={mark} aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />
      <WideLand spec={ROOM} />
      <SurfaceLayer spec={ONE_FLAME} />
    </>
  );
}
