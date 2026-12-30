"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the John Wick prop lives in its own chunk. The server renders nothing. */
export const LazyGoldCoin = dynamic(() => import("./gold-coin-layer"), {
  ssr: false,
  loading: () => null,
});
