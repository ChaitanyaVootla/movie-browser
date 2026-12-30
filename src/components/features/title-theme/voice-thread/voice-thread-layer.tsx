"use client";

import { useLayoutEffect, useRef } from "react";
import { watchPointer } from "../cave-drip/pointer";
import { stepAside } from "../cave-drip/step-aside";
import { SurfaceLayer } from "../kit/surface";
import { HIM, VOICE_THREAD } from "./voice-thread";

/** Her: one warm thread of light goes from her name into his ear, and moves like a voice. */
export default function VoiceThreadLayer() {
  const here = useRef<HTMLSpanElement>(null);
  // Before the surface measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    if (!section) return undefined;
    const ends = [stepAside(section, VOICE_THREAD.picture, HIM, 110), watchPointer(section)];
    return () => ends.forEach((end) => end());
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <SurfaceLayer spec={VOICE_THREAD} />
    </>
  );
}
