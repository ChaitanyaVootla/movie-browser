"use client";

import { useEffect, useRef } from "react";
import { SurfaceLayer } from "../kit/surface";
import { BARE_BULB, HOVER } from "./bare-bulb";

/** American Horror Story: a bare bulb on its cord before stained wallpaper, and somebody behind the paper. */
export default function BareBulbLayer() {
  const mark = useRef<HTMLSpanElement>(null);
  // A hand that only goes by takes the bulb along; the surface reports strokes and clicks, not that.
  useEffect(() => {
    let last = { x: 0, t: 0 };
    const move = (e: PointerEvent) => {
      const r = mark.current?.getBoundingClientRect();
      if (!r || e.pointerType === "touch") return;
      const x = e.clientX - r.left;
      const dt = (e.timeStamp - last.t) / 1000;
      if (dt < 0.004) return;
      Object.assign(HOVER, { x, y: e.clientY - r.top, vx: dt < 0.12 ? (x - last.x) / dt : 0, moves: HOVER.moves + 1 });
      last = { x, t: e.timeStamp };
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);
  return (
    <>
      <span ref={mark} aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />
      <SurfaceLayer spec={BARE_BULB} />
    </>
  );
}
