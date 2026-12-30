"use client";

import { useEffect, useRef } from "react";
import { clamp } from "../kit/geometry";
import { SurfaceLayer } from "../kit/surface";
import type { WideHero, WideLandSpec } from "../night-shutters/wide-land";
import { WideLand } from "../night-shutters/wide-land-layer";
import { watchHand } from "../one-way-glass/hand-at";
import type { SkinParams } from "../skin-params";
import { BLIND_SLATS, HAND } from "./blind-slats";

const EASED = [0, 0.25, 0.5, 0.75, 1].map((t) => [t, `rgb(1 4 6 / ${t * t * (3 - 2 * t)})`] as const);

/** Her sleeve comes in low at the still's edge: left of it the room is dark down there, or the sleeve lay there again and again. */
function darkBelow(ctx: CanvasRenderingContext2D, { still, height }: WideHero, end: number): void {
  const [left, right] = [end - 220, still.left + 0.07 * still.width];
  const shade = document.createElement("canvas");
  [shade.width, shade.height] = [Math.max(1, Math.round(right - left)), 100];
  const s = shade.getContext("2d");
  if (!s) return;
  const lay = (mode: GlobalCompositeOperation, g: CanvasGradient) => {
    for (const [t, colour] of EASED) g.addColorStop(t, colour);
    s.globalCompositeOperation = mode;
    s.fillStyle = g;
    s.fillRect(0, 0, shade.width, 100);
  };
  lay("source-over", s.createLinearGradient(0, 0, 0, 60));
  lay("destination-in", s.createLinearGradient(shade.width, 0, shade.width - 110, 0));
  ctx.drawImage(shade, left, height * 0.48, right - left, height * 0.54);
}

/** The blue dusk of her room goes on to the window's reveal. */
const DUSK: WideLandSpec = { picture: BLIND_SLATS.picture, end: ({ logo, height }) => logo.left + logo.width + 90 + 110 * clamp(height / 540, 0.7, 1.15), piece: [0.08, 0.2], melt: 0.45, dim: 0.75, soft: 10, softBy: 60, under: 160, more: darkBelow };

/** Blade Runner: the still's room goes on to the left as a window with an old blind before the night. */
export default function BlindSlatsLayer(_props: { params?: SkinParams }) {
  const at = useRef<HTMLDivElement>(null);
  useEffect(() => (at.current ? watchHand(at.current, HAND) : undefined), []);
  return (
    <>
      <WideLand spec={DUSK} />
      <SurfaceLayer spec={BLIND_SLATS} />
      <div ref={at} aria-hidden="true" className="pointer-events-none absolute inset-0" />
    </>
  );
}
