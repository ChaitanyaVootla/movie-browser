/**
 * Standout aspects: what the title does best (DESIGN.md -> Title, person and
 * search pages -> Insight lists). Each item is led by a small muted icon for its
 * craft, then the craft in the foreground ("Score.") and the sentence in the
 * muted colour. The items wrap in balanced columns sized to the column they sit
 * in (the parent `@container`), so 2 items read as a strip and 4 as a 2x2 or a
 * row of four.
 *
 * Neither extreme: not bordered boxes with a brand-tinted icon tile and an
 * uppercase label (generated-looking), not a bare two-column text list that
 * left the space beside it empty.
 */
import {
  Building2,
  Camera,
  Clapperboard,
  Drama,
  Film,
  Flame,
  Music,
  PenTool,
  Shirt,
  Sparkles,
  Star,
  Volume2,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { containerColumns, INSIGHT_ITEM, INSIGHT_LIST } from "./insight-columns";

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

const HIGHLIGHT_ICONS: Record<string, LucideIcon> = {
  score: Music,
  sound: Volume2,
  acting: Drama,
  direction: Clapperboard,
  cinematography: Camera,
  vfx: Sparkles,
  practical: Wrench,
  writing: PenTool,
  editing: Film,
  production: Building2,
  costume: Shirt,
  stunt: Flame,
};

export function StandoutAspects({ highlights, className, maxItems = 4 }: StandoutAspectsProps) {
  if (!highlights?.length) return null;
  const items = highlights.slice(0, maxItems);

  return (
    <section className={cn("@container space-y-3", className)}>
      <h3 className="text-sm font-semibold text-foreground">Standout aspects</h3>
      <ul className={cn(INSIGHT_LIST, containerColumns(items.length))}>
        {items.map((item, index) => {
          const Icon = HIGHLIGHT_ICONS[item.subcategory] ?? Star;
          return (
            <li key={`${item.subcategory}-${index}`} className={cn(INSIGHT_ITEM, "flex gap-2.5")}>
              <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <p className="text-sm leading-relaxed">
                <span className="font-medium text-foreground">
                  {HIGHLIGHT_LABELS[item.subcategory] ?? item.subcategory}.
                </span>{" "}
                <span className="text-muted-foreground">{item.text}</span>
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
