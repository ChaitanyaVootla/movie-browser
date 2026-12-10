"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Alien prop lives in its own chunk. The server renders nothing. */
export const LazyAlienEgg = dynamic(() => import("./alien-egg-layer"), {
  ssr: false,
  loading: () => null,
});
