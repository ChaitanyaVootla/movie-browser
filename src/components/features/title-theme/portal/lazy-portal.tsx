"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Rick and Morty prop lives in its own chunk. The server renders nothing. */
export const LazyPortal = dynamic(() => import("./portal-layer"), {
  ssr: false,
  loading: () => null,
});
