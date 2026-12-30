"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the The Vampire Diaries prop lives in its own chunk. The server renders nothing. */
export const LazyWitchCandles = dynamic(() => import("./witch-candles-layer"), {
  ssr: false,
  loading: () => null,
});
