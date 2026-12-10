"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Raiders of the Lost Ark prop lives in its own chunk. The server renders nothing. */
export const LazyIdol = dynamic(() => import("./idol-layer"), {
  ssr: false,
  loading: () => null,
});
