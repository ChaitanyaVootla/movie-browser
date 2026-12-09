"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the HUD's motion and drawing live in their own
 * chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyHud = dynamic(() => import("./hud-layer"), {
  ssr: false,
  loading: () => null,
});
