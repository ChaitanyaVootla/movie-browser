"use client";

import { useEffect } from "react";
import { BodiesLayer } from "../ring-mail/bodies-layer";
import { piecemeal } from "../kit/surface/bake";
import type { SkinParams } from "../skin-params";
import { readyShape } from "./shape";
import { grip, TRIDENT } from "./trident";

/** Aquaman: the golden trident in his sea. A press that stays is told to the prop, also when it sleeps. */
export default function GoldTridentLayer(_props: { params?: SkinParams }) {
  useEffect(() => piecemeal(readyShape(), () => undefined), []);
  useEffect(() => {
    const down = (e: PointerEvent) => {
      Object.assign(grip, { down: true, since: performance.now() });
      // The kit wakes a prop for a hand that moves, not for one that only presses.
      e.target?.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: e.clientX, clientY: e.clientY, pointerType: "mouse", pointerId: -7 }));
    };
    const up = () => (grip.down = false);
    const ends = ["pointerup", "pointercancel", "blur"] as const;
    window.addEventListener("pointerdown", down, { passive: true });
    for (const name of ends) window.addEventListener(name, up, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", down);
      for (const name of ends) window.removeEventListener(name, up);
    };
  }, []);
  return <BodiesLayer spec={TRIDENT} />;
}
