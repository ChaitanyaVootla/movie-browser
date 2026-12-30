"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Guardians of the Galaxy Vol prop lives in its own chunk. The server renders nothing. */
export const LazyZune = dynamic(() => import("./zune-layer"), {
  ssr: false,
  loading: () => null,
});
