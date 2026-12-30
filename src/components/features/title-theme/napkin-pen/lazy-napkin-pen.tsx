"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the The Wolf of Wall Street prop lives in its own chunk. The server renders nothing. */
export const LazyNapkinPen = dynamic(() => import("./napkin-pen-layer"), {
  ssr: false,
  loading: () => null,
});
