"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the The Godfather prop lives in its own chunk. The server renders nothing. */
export const LazyOranges = dynamic(() => import("./oranges-layer"), {
  ssr: false,
  loading: () => null,
});
