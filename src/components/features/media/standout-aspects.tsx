/**
 * Standout aspects: what the film does best, as a quiet typographic list
 * (DESIGN.md -> Title, person and search pages -> Insight lists). Each item is
 * one sentence led by its craft in the foreground ("Score."), the sentence in
 * the muted colour, items separated by hairlines, two columns from sm.
 *
 * It used to be a grid of bordered boxes, each with a tinted icon tile, under
 * an uppercase label: decoration that read as generated. No icons, no boxes,
 * no per-item colour.
 */
import { cn } from "@/lib/utils";

interface HighlightItem {
  subcategory: string;
  text: string;
}

interface StandoutAspectsProps {
  highlights: HighlightItem[];
  className?: string;
  maxItems?: number;
}

/** The craft each highlight is about, in sentence case. */
export const HIGHLIGHT_LABELS: Record<string, string> = {
  score: "Score",
  sound: "Sound",
  acting: "Acting",
  direction: "Direction",
  cinematography: "Cinematography",
  vfx: "Visual effects",
  practical: "Practical effects",
  writing: "Writing",
  editing: "Editing",
  production: "Production",
  costume: "Costume",
  stunt: "Stunts",
};

export function StandoutAspects({ highlights, className, maxItems = 4 }: StandoutAspectsProps) {
  if (!highlights?.length) return null;
  const items = highlights.slice(0, maxItems);

  return (
    <section className={cn("space-y-2", className)}>
      <h3 className="text-sm font-semibold text-foreground">Standout aspects</h3>
      <ul className="grid gap-x-8 sm:grid-cols-2">
        {items.map((item, index) => (
          <li
            key={`${item.subcategory}-${index}`}
            className="border-t border-border py-3 text-sm leading-relaxed"
          >
            <span className="font-medium text-foreground">
              {HIGHLIGHT_LABELS[item.subcategory] ?? item.subcategory}.
            </span>{" "}
            <span className="text-muted-foreground">{item.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
