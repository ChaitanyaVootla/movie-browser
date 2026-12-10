"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Pulp Fiction prop lives in its own chunk. The server renders nothing. */
export const LazyBriefcase = dynamic(() => import("./briefcase-layer"), {
  ssr: false,
  loading: () => null,
});
