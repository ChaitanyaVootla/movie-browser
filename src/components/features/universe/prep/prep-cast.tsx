import Image from "next/image";
import type { CSSProperties } from "react";
import { isSeenHref, type ViewerLibrary } from "@/lib/features/seen";
import { cn } from "@/lib/utils";
import type { BuilderHero, BuilderTitle } from "./prep-builder";
import styles from "./prep.module.css";

/** "11 earlier titles", and once the viewer's library is in, how many of them they saw. */
export function earlierLabel(
  keys: string[],
  titles: Record<string, BuilderTitle>,
  library: ViewerLibrary | null
): string {
  const own = keys.length;
  if (own === 0) return "No earlier titles";
  const base = `${own} earlier ${own === 1 ? "title" : "titles"}`;
  if (!library) return base;
  const seen = keys.filter((key) => {
    const title = titles[key];
    return title ? isSeenHref(title.href, library) : false;
  }).length;
  if (seen === 0) return base;
  return seen === own ? `${base}, all seen` : `${base}, ${seen} seen`;
}

/**
 * The cast as a grid of small portrait toggles. As many columns as fit (about
 * 8.5rem each, never over 10rem), so a wide screen shows more faces instead of
 * bigger ones: the portraits are TMDB `w342`, at least twice a tile's width.
 * Under the name: the actor. Then the years-on-screen strand and one count.
 */
export function CastGrid({
  heroes,
  titles,
  selected,
  library,
  onToggle,
}: {
  heroes: BuilderHero[];
  titles: Record<string, BuilderTitle>;
  selected: Set<number>;
  library: ViewerLibrary | null;
  onToggle: (id: number) => void;
}) {
  return (
    <ul className={styles.castGrid}>
      {heroes.map((hero) => {
        const on = selected.has(hero.id);
        const ownKeys = hero.versions.find((version) => version.arrives)?.titleKeys ?? [];
        const faces = hero.versions.length;
        const also = hero.otherRoles[0]?.role;
        const more = [
          faces > 1 ? `played by ${faces} actors` : null,
          also ? `${hero.actor} also played ${also}` : null,
        ].filter((part): part is string => part !== null);
        return (
          <li key={hero.id}>
            <button
              type="button"
              className={styles.tile}
              aria-pressed={on}
              onClick={() => onToggle(hero.id)}
              title={more.length > 0 ? `${hero.role}: ${more.join("; ")}` : undefined}
            >
              <span className={styles.tileArt}>
                {hero.portraitUrl && (
                  <Image
                    src={hero.portraitUrl}
                    alt=""
                    fill
                    sizes="160px"
                    unoptimized
                    className={cn(styles.tileFace, "object-cover")}
                  />
                )}
                <span className={styles.tileCheck} aria-hidden="true">
                  ✓
                </span>
                {faces > 1 && (
                  <span className={styles.tileFaces} aria-hidden="true">
                    {faces} actors
                  </span>
                )}
              </span>
              <span className="mt-2 block truncate text-sm font-semibold leading-tight">
                {hero.role}
              </span>
              <span className="block truncate text-xs font-medium text-muted-foreground">
                {hero.actor}
              </span>
              <span className={styles.strandRow}>
                <span className={styles.strand} aria-hidden="true">
                  {hero.marks.map((mark, index) => (
                    <span
                      key={index}
                      className={styles.mark}
                      data-kind={mark.kind}
                      style={{ "--x": mark.x } as CSSProperties}
                    />
                  ))}
                </span>
              </span>
              <span className="mt-1 block truncate text-[11px] font-medium text-muted-foreground tabular-nums">
                {earlierLabel(ownKeys, titles, library)}
              </span>
              {more.length > 0 && <span className="sr-only">{`, ${more.join(", ")}`}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
