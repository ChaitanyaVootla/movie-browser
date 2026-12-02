import type { ReactNode } from "react";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { InfoNote } from "./info-note";

/*
 * The top of a section on a Spotlight page: its heading, an optional short
 * `lead` (one visible line: a fact the heading cannot carry), and the note
 * behind the info icon (`children`: what is counted, the sample, the caveats).
 *
 * A lens body renders on its own page (sub-headings are h2) and, cut down, in a
 * hub chapter under that lens's h2 (sub-headings are h3): hence `level`.
 */

export type HeadingLevel = "h2" | "h3";

export function Intro({
  id,
  heading,
  level = "h2",
  lead,
  noteLabel,
  children,
}: {
  /** Id of the heading text, for `aria-labelledby` on the section. */
  id: string;
  heading: string;
  level?: HeadingLevel;
  /** One short visible line under the heading. */
  lead?: ReactNode;
  noteLabel?: string;
  /** The explanation, opened from the info icon. Text and inline elements only. */
  children?: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-start gap-1">
        <SectionHeading as={level} className="min-w-0">
          <span id={id}>{heading}</span>
        </SectionHeading>
        {children != null && children !== false && (
          // As tall as the heading's first line (text-xl: 1.75rem), so the icon
          // centres on that line when the heading wraps.
          <span className="flex h-7 flex-none items-center">
            <InfoNote id={id} label={noteLabel} about={heading}>
              {children}
            </InfoNote>
          </span>
        )}
      </div>
      {lead != null && lead !== false && (
        <p className="max-w-2xl text-sm text-muted-foreground">{lead}</p>
      )}
    </div>
  );
}
