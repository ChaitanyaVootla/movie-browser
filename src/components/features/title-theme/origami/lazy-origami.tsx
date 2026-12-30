"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Money Heist prop lives in its own chunk. The server renders nothing. */
export const LazyOrigami = dynamic(() => import("./origami-layer"), {
  ssr: false,
  loading: () => null,
});
