"use client";

import dynamic from "next/dynamic";

/** Client-only, lazily loaded: the Monsters, Inc prop lives in its own chunk. The server renders nothing. */
export const LazyClosetDoor = dynamic(() => import("./closet-door-layer"), {
  ssr: false,
  loading: () => null,
});
