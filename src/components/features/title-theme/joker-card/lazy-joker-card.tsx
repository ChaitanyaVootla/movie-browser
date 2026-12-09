"use client";

import dynamic from "next/dynamic";

/**
 * Client-only, lazily loaded: the card's physics, drawing and burn live in
 * their own chunk, never in a route's entry JS. The server renders nothing.
 */
export const LazyJokerCard = dynamic(() => import("./joker-card-layer"), {
  ssr: false,
  loading: () => null,
});
