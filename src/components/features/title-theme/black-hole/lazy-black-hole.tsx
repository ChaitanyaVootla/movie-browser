"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the shader, the geodesic integrator and the GL
 * runner live in their own chunk, never in a route's entry JS. Until it loads
 * (and if WebGL is unavailable) the CSS black hole rendered on the server shows.
 */
export const LazyBlackHoleCanvas = dynamic(() => import("./black-hole-canvas"), {
  ssr: false,
  loading: () => null,
});
