"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Suicide Squad prop lives in its own chunk. The server renders nothing. */
export const LazyHarleyBat = dynamic(() => import("./harley-bat-layer"), {
  ssr: false,
  loading: () => null,
});
