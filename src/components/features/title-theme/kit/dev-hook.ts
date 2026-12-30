/**
 * What a prop shows the review tools in development: `window.__prop`. The shoot
 * script reads it to find the prop, poke it and time it. Nothing in production.
 */
import type { Point, Rect } from "./geometry";

export interface PropHook {
  id: string;
  /** The prop's main body in CLIENT pixels (what a visitor sees at rest), or null before the first layout. */
  box: () => Rect | null;
  /** Where a click triggers the big event, in client pixels. Default: the middle of `box`. */
  click?: () => Point | null;
  /** Frame counter and summed frame work in ms (pass the same object to createPropLoop's `stats`). */
  stats?: { frames: number; workMs: number };
  /** Anything a review wants to jump to: { open: () => ..., burn: () => ... }. */
  force?: Record<string, () => void>;
}

/** Registers the hook in development; returns the cleanup. */
export function exposeProp(hook: PropHook): () => void {
  if (process.env.NODE_ENV === "production") return () => undefined;
  const w = window as unknown as { __prop?: PropHook };
  w.__prop = hook;
  return () => {
    if (w.__prop === hook) delete w.__prop;
  };
}
