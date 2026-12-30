"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Coco prop lives in its own chunk. The server renders nothing. */
export const LazyCocoGuitar = dynamic(() => import("./coco-guitar-layer"), {
  ssr: false,
  loading: () => null,
});
