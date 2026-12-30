"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the WandaVision prop lives in its own chunk. The server renders nothing. */
export const LazyEraTv = dynamic(() => import("./era-tv-layer"), {
  ssr: false,
  loading: () => null,
});
