import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import kit from "./kit.module.css";

/**
 * One horizontal bar: a track and a fill that is `share` (0 to 1) of it. The
 * fill grows in as the bar scrolls into view where the browser supports it.
 * Decorative: the number it draws is always printed beside it.
 *
 * No hooks, so it renders in server and client components alike.
 */
export function Bar({ share, className }: { share: number; className?: string }) {
  const clamped = Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 0;
  return (
    <span className={cn(kit.barTrack, className)} aria-hidden="true">
      <span className={kit.barFill} style={{ "--share": clamped } as CSSProperties} />
    </span>
  );
}
