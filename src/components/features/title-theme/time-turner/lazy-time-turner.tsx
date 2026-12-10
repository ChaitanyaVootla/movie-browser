"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the Time-Turner's meshes, shaders and motion live
 * in their own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyTimeTurner = dynamic(() => import("./time-turner-canvas"), {
  ssr: false,
  loading: () => null,
});
