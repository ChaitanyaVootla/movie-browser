"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Game of Thrones prop lives in its own chunk. The server renders nothing. */
export const LazyRaven = dynamic(() => import("./raven-layer"), {
  ssr: false,
  loading: () => null,
});
