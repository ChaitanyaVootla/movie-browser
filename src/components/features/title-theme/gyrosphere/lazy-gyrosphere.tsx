"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Jurassic World prop lives in its own chunk. The server renders nothing. */
export const LazyGyrosphere = dynamic(() => import("./gyrosphere-layer"), {
  ssr: false,
  loading: () => null,
});
