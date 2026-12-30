"use client";

import { useEffect } from "react";
import { BodiesLayer } from "../ring-mail/bodies-layer";
import { BOW_STRING, hand } from "./bow-string";

/** Arrow: bow, wet string and a green-feathered arrow close by, pointing down the still's own night. */
export default function BowStringLayer() {
  useEffect(() => {
    const down = () => (hand.down = true);
    const up = () => (hand.down = false);
    const ends = ["pointerup", "pointercancel", "blur"] as const;
    window.addEventListener("pointerdown", down, { passive: true });
    for (const name of ends) window.addEventListener(name, up, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", down);
      for (const name of ends) window.removeEventListener(name, up);
    };
  }, []);
  return <BodiesLayer spec={BOW_STRING} />;
}
