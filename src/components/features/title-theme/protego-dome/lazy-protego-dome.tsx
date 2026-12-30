"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Deathly Hallows: Part 2 prop lives in its own chunk. The server renders nothing. */
export const LazyProtegoDome = dynamic(() => import("./protego-dome-layer"), {
  ssr: false,
  loading: () => null,
});
