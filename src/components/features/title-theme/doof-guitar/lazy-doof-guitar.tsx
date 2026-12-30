"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Mad Max: Fury Road prop lives in its own chunk. The server renders nothing. */
export const LazyDoofGuitar = dynamic(() => import("./doof-guitar-layer"), {
  ssr: false,
  loading: () => null,
});
