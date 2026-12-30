"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: this prop lives in its own chunk. The server renders nothing. */
export const LazyYellowJelly = dynamic(() => import("./yellow-jelly-layer"), {
  ssr: false,
  loading: () => null,
});
