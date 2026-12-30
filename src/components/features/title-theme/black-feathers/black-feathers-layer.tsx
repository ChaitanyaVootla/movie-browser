"use client";

import { SurfaceLayer } from "../kit/surface";
import { BLACK_FEATHERS } from "./black-feathers";

/** Black Swan: a white plumage through which black feathers push. */
export default function BlackFeathersLayer() {
  return <SurfaceLayer spec={BLACK_FEATHERS} />;
}
