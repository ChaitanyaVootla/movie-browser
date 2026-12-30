"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the The Umbrella Academy prop lives in its own chunk. The server renders nothing. */
export const LazyUmbrella = dynamic(() => import("./umbrella-layer"), {
  ssr: false,
  loading: () => null,
});
