"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Captain America: The First Avenger prop lives in its own chunk. The server renders nothing. */
export const LazyShield = dynamic(() => import("./shield-layer"), {
  ssr: false,
  loading: () => null,
});
