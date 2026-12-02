import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { InfoNote } from "./info-note";
import kit from "./kit.module.css";

/**
 * A page's or a chapter's one big number, what it counts, and the note that
 * says how it was counted behind an info icon. The figure's size and face are
 * the caller's (`figureClassName`): a hub chapter, a lens page header and a
 * country page each set their own.
 */
export function FigureLine({
  figure,
  unit,
  figureClassName,
  figureStyle,
  noteId,
  note,
  className,
}: {
  figure: ReactNode;
  /** What the figure counts, when the figure does not say it itself. */
  unit?: string | null;
  figureClassName: string;
  /** For a view-transition name. */
  figureStyle?: CSSProperties;
  /** Unique on the page. Required with `note`. */
  noteId?: string;
  /** How the figure was counted. Text and inline elements only. */
  note?: ReactNode;
  className?: string;
}) {
  const hasNote = noteId !== undefined && note != null && note !== false;
  return (
    <p className={cn("flex flex-wrap items-baseline gap-x-3 gap-y-1", className)}>
      <span className={figureClassName} style={figureStyle}>
        {figure}
      </span>
      {(unit || hasNote) && (
        <span
          className={cn(kit.figureUnit, "text-base font-medium text-muted-foreground md:text-lg")}
        >
          {unit}
          {hasNote && (
            <InfoNote id={noteId} about={unit ?? undefined}>
              {note}
            </InfoNote>
          )}
        </span>
      )}
    </p>
  );
}
