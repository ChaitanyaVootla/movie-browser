"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Avengers: Age of Ultron prop lives in its own chunk. The server renders nothing. */
export const LazySokovia = dynamic(() => import("./sokovia-layer"), {
  ssr: false,
  loading: () => null,
});
