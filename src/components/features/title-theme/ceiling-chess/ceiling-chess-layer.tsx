"use client";

import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { CEILING_CHESS } from "./ceiling-chess";

/** The Queen's Gambit: big old wooden chess men hang from the dark ceiling and play the opening the series is named after. */
export default function CeilingChessLayer(_props: { params?: SkinParams }) {
  return <BodiesLayer spec={CEILING_CHESS} />;
}
