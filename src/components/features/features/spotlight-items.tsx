import Image from "next/image";
import { DeferredImg } from "@/components/features/layout/deferred-img";
import { TMDB_IMAGE_BASE } from "@/lib/constants";
import type { FeaturePreviewItem } from "@/lib/features/links.generated";
import type { FeaturePage } from "@/lib/features/registry";
import { getUniverse } from "@/lib/universes";
import { cn } from "@/lib/utils";
import { condensedFace, duneFace, loreFace, loreTitleFace, scienceFace } from "./spotlight-fonts";
import styles from "./spotlight-preview.module.css";

/**
 * Shared by the home Spotlight panels and the Spotlight banner: a page's palette
 * and display face, and the row of its top films, series and people.
 */

/** The page's scoped palette and its display-font variable, as class names. */
export function spotlightTheme(feature: FeaturePage): string {
  if (feature.source.type === "year") return cn(styles.year, condensedFace.variable);
  const template = getUniverse(feature.source.slug)?.template;
  if (template === "prep") return cn(styles.prep, condensedFace.variable);
  if (template === "guide") return cn(styles.dune, duneFace.variable);
  if (template === "science") return cn(styles.science, scienceFace.variable);
  return cn(styles.lore, loreFace.variable, loreTitleFace.variable);
}

export interface CurrentItem {
  type: FeaturePreviewItem["type"];
  id: number;
}

/** What the tile of the page you are on says instead of its figure. A person keeps their name. */
const CURRENT_LEAD: Record<FeaturePreviewItem["type"], string | null> = {
  movie: "This film",
  series: "This show",
  person: null,
};

/** How many tiles the narrowest banner shows: the current one must be among them. */
const ALWAYS_VISIBLE = 4;

function isCurrent(item: FeaturePreviewItem, current: CurrentItem | undefined): boolean {
  return current !== undefined && item.type === current.type && item.id === current.id;
}

/**
 * The order the items are shown in. The snapshot's order stands, except that the
 * tile of the page you are on is moved to the front when it would otherwise be
 * past the tiles a narrow row has room for.
 */
export function orderItems(
  items: readonly FeaturePreviewItem[],
  current?: CurrentItem
): FeaturePreviewItem[] {
  const index = items.findIndex((item) => isCurrent(item, current));
  if (index < ALWAYS_VISIBLE) return [...items];
  const found = items[index];
  if (!found) return [...items];
  return [found, ...items.slice(0, index), ...items.slice(index + 1)];
}

function tmdb(path: string, size: "w185" | "w300"): string {
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

function itemKey(item: FeaturePreviewItem): string {
  return `${item.type}:${item.id}`;
}

/**
 * A wide card on a home panel. A film or series is its backdrop with the figure
 * and the name on a scrim at the foot; a person is their portrait on the left
 * with the words beside it. Both are the same 16:9 box, so a row mixes them.
 */
function WideCard({ item }: { item: FeaturePreviewItem }) {
  if (item.type === "person") {
    return (
      <li className={cn(styles.card, styles.cardPerson)} data-card="person">
        <span className={styles.cardFace}>
          <DeferredImg
            src={tmdb(item.image, "w185")}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
        </span>
        <span className={styles.cardText}>
          <span className={cn(styles.cardLead, "line-clamp-2 text-base")}>{item.lead}</span>
          <span className={cn(styles.cardName, "line-clamp-2 text-xs")}>{item.note}</span>
        </span>
      </li>
    );
  }
  return (
    <li className={styles.card} data-card="title">
      <span className={styles.cardArt}>
        <DeferredImg
          // The backdrop when TMDB has one, else the poster (cropped to the card).
          // Deferred on the home page so it does not compete with the hero image.
          src={tmdb(item.wide ?? item.image, "w300")}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </span>
      <span className={styles.cardText}>
        <span className={cn(styles.cardLead, "text-lg")}>
          {item.lead} <span className={cn(styles.cardNote, "text-xs")}>{item.note}</span>
        </span>
        <span className={cn(styles.cardName, "truncate text-xs font-medium")}>{item.name}</span>
      </span>
    </li>
  );
}

interface SpotlightItemsProps {
  items: readonly FeaturePreviewItem[];
  /** `panel`: wide cards (home panels). `banner`: small poster tiles (title and person pages). */
  variant: "panel" | "banner";
  /** Banner only: the title or person whose page this is on; its tile is marked. */
  current?: CurrentItem;
}

/**
 * One row that always fills the width: the CSS shows as many items as fit and
 * clips the rest (see `.items`). Every item is in the HTML, so the list reads the
 * same at any width. The images are lazy; a clipped item's image is not fetched
 * until it is on screen.
 *
 * Not links: the panel or banner around the row is the one link.
 */
export function SpotlightItems({ items, variant, current }: SpotlightItemsProps) {
  if (items.length === 0) return null;

  if (variant === "panel") {
    return (
      <ul className={cn(styles.items, styles.cards)} data-spotlight-items="panel">
        {items.map((item) => (
          <WideCard key={itemKey(item)} item={item} />
        ))}
      </ul>
    );
  }

  return (
    <ul className={cn(styles.items, styles.bannerItems)} data-spotlight-items="banner">
      {orderItems(items, current).map((item) => {
        const here = isCurrent(item, current);
        return (
          <li
            key={itemKey(item)}
            className={cn(styles.item, here && styles.itemCurrent)}
            data-current={here ? "true" : undefined}
          >
            <span className={styles.itemArt}>
              <Image
                src={tmdb(item.image, "w185")}
                alt={item.name}
                fill
                sizes="72px"
                unoptimized
                className="object-cover"
              />
            </span>
            <span className={cn(styles.itemLead, "truncate text-sm")}>
              {(here && CURRENT_LEAD[item.type]) || item.lead}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
