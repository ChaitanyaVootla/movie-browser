"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Riverdale prop lives in its own chunk. The server renders nothing. */
export const LazyMilkshake = dynamic(() => import("./milkshake-layer"), {
  ssr: false,
  loading: () => null,
});
