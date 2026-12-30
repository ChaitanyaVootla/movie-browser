"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Peaky Blinders prop lives in its own chunk. The server renders nothing. */
export const LazyRazorCap = dynamic(() => import("./razor-cap-layer"), {
  ssr: false,
  loading: () => null,
});
