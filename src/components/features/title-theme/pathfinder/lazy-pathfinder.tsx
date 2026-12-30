"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the The Martian prop lives in its own chunk. The server renders nothing. */
export const LazyPathfinder = dynamic(() => import("./pathfinder-layer"), {
  ssr: false,
  loading: () => null,
});
