"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Order of the Phoenix prop lives in its own chunk. The server renders nothing. */
export const LazyProphecyOrb = dynamic(() => import("./prophecy-orb-layer"), {
  ssr: false,
  loading: () => null,
});
