"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Gone Girl prop lives in its own chunk. The server renders nothing. */
export const LazyClueEnvelope = dynamic(() => import("./clue-envelope-layer"), {
  ssr: false,
  loading: () => null,
});
