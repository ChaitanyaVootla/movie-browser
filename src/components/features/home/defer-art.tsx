"use client";

import type { ReactNode } from "react";
import { DeferArtContext } from "@/hooks/use-after-page-load";

/**
 * Wrap the parts of a page whose art should wait for the page's `load` event,
 * so it does not share the connection with the LCP image (see
 * `use-after-page-load.ts`). Server children stay server components.
 */
export function DeferArtUntilLoad({ children }: { children: ReactNode }) {
  return <DeferArtContext.Provider value>{children}</DeferArtContext.Provider>;
}
