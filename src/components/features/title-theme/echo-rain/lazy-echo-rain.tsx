"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: this prop lives in its own chunk. The server renders nothing. */
export const LazyEchoRain = dynamic(() => import("./echo-rain-layer"), {
  ssr: false,
  loading: () => null,
});
