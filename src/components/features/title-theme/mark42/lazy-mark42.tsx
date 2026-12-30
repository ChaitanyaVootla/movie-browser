"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Iron Man 3 prop lives in its own chunk. The server renders nothing. */
export const LazyMark42 = dynamic(() => import("./mark42-layer"), {
  ssr: false,
  loading: () => null,
});
