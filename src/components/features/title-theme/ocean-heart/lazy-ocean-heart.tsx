"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Titanic prop lives in its own chunk. The server renders nothing. */
export const LazyOceanHeart = dynamic(() => import("./ocean-heart-layer"), {
  ssr: false,
  loading: () => null,
});
