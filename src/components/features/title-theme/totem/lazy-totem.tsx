"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the top's motion, shader and loop live in their
 * own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyTotem = dynamic(() => import("./totem-canvas"), {
  ssr: false,
  loading: () => null,
});
