"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Lucifer prop lives in its own chunk. The server renders nothing. */
export const LazyDevilWings = dynamic(() => import("./devil-wings-layer"), {
  ssr: false,
  loading: () => null,
});
