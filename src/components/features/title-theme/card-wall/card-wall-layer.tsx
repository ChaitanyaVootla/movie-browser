"use client";

import { SurfaceLayer } from "../kit/surface";
import { CARD_WALL } from "./card-wall";

/** Now You See Me: a wall of playing cards that carries the title and turns under the hand. */
export default function CardWallLayer() {
  return <SurfaceLayer spec={CARD_WALL} />;
}
