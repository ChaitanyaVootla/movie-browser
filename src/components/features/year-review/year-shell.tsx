import { Big_Shoulders } from "next/font/google";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LensDock } from "./lens-dock";
import { LENSES, lensTransitionName, type LensPart } from "./lenses";
import styles from "./year.module.css";

/**
 * The display face of the year review. Exported for the country and language
 * pages, which wear the same numerals (one font declaration, not two).
 */
export const yearDisplay = Big_Shoulders({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-year-display",
});

/*
 * How a lens's title and figure move between its section header on the hub and
 * the header of its own page (the permalink one way, a dock pill the other). The
 * `::view-transition-*` pseudo-elements live on the document root, so they
 * cannot be written in a CSS module; this is the one global block, limited to
 * this feature's own names. Reduced motion: these rules are not applied, and
 * globals.css already turns every view transition into an instant swap.
 */
function names(part: LensPart, pseudo: string): string {
  return LENSES.map(
    (lens) => `::view-transition-${pseudo}(${lensTransitionName(lens.slug, part)})`
  ).join(",");
}

const PARTS: LensPart[] = ["title", "figure"];

const TRANSITION_CSS = [
  "@media (prefers-reduced-motion: no-preference){",
  `${PARTS.map((part) => names(part, "group")).join(",")}{animation-duration:460ms;animation-timing-function:cubic-bezier(0.2,0.8,0.2,1)}`,
  // Text keeps its own aspect while the box grows, pinned to the left edge.
  `${PARTS.flatMap((part) => [names(part, "old"), names(part, "new")]).join(",")}{width:100%;height:100%;object-fit:contain;object-position:left top}`,
  "}",
].join("");

/** The wrapper every year-in-review page shares: palette, display face, pill dock. */
export function YearShell({ year, children }: { year: number; children: ReactNode }) {
  return (
    <div
      // No top padding for the navbar: the dock is the first thing in the flow
      // and sits in the navbar's row (year.module.css, `--yr-dock-top`).
      className={cn(styles.page, yearDisplay.variable, "dark min-h-dvh text-foreground")}
      // The whole page is black, so the status bar stays black too (ThemeColorSync).
      data-hero-root
    >
      <style>{TRANSITION_CSS}</style>
      {/* Keyed: switching year gives a new dock, with a scroll spy on the new page's sections. */}
      <LensDock key={year} year={year} />
      {children}
    </div>
  );
}
