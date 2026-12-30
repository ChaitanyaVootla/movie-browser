"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Star Wars: The Force Awakens prop lives in its own chunk. The server renders nothing. */
export const LazyCrossguard = dynamic(() => import("./crossguard-layer"), {
  ssr: false,
  loading: () => null,
});
