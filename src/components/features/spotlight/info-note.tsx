import { Info } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import kit from "./kit.module.css";

/*
 * The small "i" beside a heading or a figure, and the note it opens: what a
 * number counts, from what sample, and what it leaves out. The Spotlight pages
 * state that for every number; it used to run as a paragraph under every
 * heading, between the lists. It is one tap away now, not in the way.
 *
 * A native popover (`popover` + `popovertarget`), not the Radix one:
 * - the note stays in the server HTML (a Radix popover renders its content only
 *   while open, and these pages put every sentence in the HTML);
 * - no client JavaScript: this is a server component, and a page can carry
 *   thirty of them for the cost of their markup;
 * - it opens in the top layer, so no `overflow: clip` strip, sticky scene or
 *   `content-visibility` chapter can cut it off.
 *
 * Everything is a phrasing element (`button`, `span`), so a note can sit inside
 * a heading or a paragraph. Pass text and inline elements only: a block element
 * inside a `<p>` would be re-parented by the browser and break hydration.
 *
 * A browser without the popover attribute (before 2024) shows the note as a
 * plain bordered line under its heading, which is what the page did before.
 */

/** Characters that are safe in an id and in a CSS dashed ident. */
function safeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, "-");
}

export function InfoNote({
  id,
  label = "How this is counted",
  about,
  className,
  children,
}: {
  /** Unique on the page; the note's own id and anchor name are derived from it. */
  id: string;
  /** What the button is called and the small line at the top of the note. */
  label?: string;
  /** What the note is about, for screen readers: "How this is counted: {about}". */
  about?: string;
  className?: string;
  children: ReactNode;
}) {
  const key = safeId(id);
  const noteId = `${key}-note`;
  const anchor = `--note-${key}`;
  return (
    <>
      <button
        type="button"
        popoverTarget={noteId}
        aria-label={about ? `${label}: ${about}` : label}
        className={cn(kit.noteButton, className)}
        style={{ anchorName: anchor } as CSSProperties}
      >
        <Info aria-hidden="true" className="size-4" />
      </button>
      <span
        id={noteId}
        popover="auto"
        role="note"
        className={kit.note}
        style={{ positionAnchor: anchor } as CSSProperties}
      >
        <span className={kit.noteLabel}>{label}</span>
        {children}
      </span>
    </>
  );
}
