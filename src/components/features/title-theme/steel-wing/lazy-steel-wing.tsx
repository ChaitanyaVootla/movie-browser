"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: this prop lives in its own chunk. The server renders nothing. */
export const LazySteelWing = dynamic(() => import("./steel-wing-layer"), {
  ssr: false,
  loading: () => null,
});
