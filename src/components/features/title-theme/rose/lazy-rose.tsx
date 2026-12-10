"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Beauty and the Beast prop lives in its own chunk. The server renders nothing. */
export const LazyRose = dynamic(() => import("./rose-layer"), {
  ssr: false,
  loading: () => null,
});
