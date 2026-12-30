"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: this prop lives in its own chunk. The server renders nothing. */
export const LazyVinylGroove = dynamic(() => import("./vinyl-groove-layer"), {
  ssr: false,
  loading: () => null,
});
