import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { InlinePendingSpinner } from "@/components/features/layout/nav-pending";
import { TMDB_IMAGE_BASE } from "@/lib/constants";
import { PAGE_PADDING_X } from "@/lib/design";
import { featureActionLabel, getBacklinksFor, type FeatureLinkType } from "@/lib/features/links";
import { FEATURE_PREVIEWS } from "@/lib/features/links.generated";
import type { FeaturePage } from "@/lib/features/registry";
import { cn } from "@/lib/utils";
import { SpotlightItems, spotlightTheme, type CurrentItem } from "./spotlight-items";
import styles from "./spotlight-preview.module.css";

interface FeatureLinksProps {
  type: FeatureLinkType;
  /** TMDB id of the movie, series or person. */
  id: number;
  className?: string;
}

/**
 * One banner: a strip of the Spotlight page itself. Its backdrop sits behind the
 * copy and fades into black; on the black, a row of the page's top films, series
 * and people fills whatever width is left, with the tile of the page you are on
 * marked. The whole banner is the link. Always dark, in the page's own palette
 * and display face, like the page it opens.
 */
function SpotlightBanner({ feature, current }: { feature: FeaturePage; current: CurrentItem }) {
  const { backdropPath } = feature.art;
  const items = FEATURE_PREVIEWS[feature.id]?.items ?? [];
  return (
    <Link
      href={feature.href}
      prefetch={false}
      data-spotlight-banner={feature.id}
      className={cn(
        styles.banner,
        "dark group rounded-xl text-foreground",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
        spotlightTheme(feature)
      )}
    >
      {backdropPath && (
        <span className={styles.bannerArt} aria-hidden="true">
          {/* A plain <img>: the TMDB fallback script can only reroute an image element. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`${TMDB_IMAGE_BASE}/w780${backdropPath}`}
            alt=""
            loading="lazy"
            decoding="async"
          />
        </span>
      )}

      <div className={styles.bannerBody}>
        <div className="flex min-w-0 flex-col items-start gap-3">
          <span className="block min-w-0">
            <span className={cn(styles.bannerEyebrow, "block text-xs font-medium")}>
              In the spotlight
            </span>
            <span className={cn(styles.bannerTitle, "mt-1 block text-2xl")}>{feature.title}</span>
            <span className="mt-1 line-clamp-2 text-sm text-white/75">{feature.blurb}</span>
          </span>
          {/* Looks like a button, is part of the banner's link (the banner is the target). */}
          <span className="inline-flex h-10 shrink-0 items-center gap-2 rounded-md bg-white/15 px-4 text-sm font-medium whitespace-nowrap text-white backdrop-blur-sm transition-colors group-hover:bg-white/25 motion-reduce:transition-none">
            {featureActionLabel(feature)}
            <InlinePendingSpinner />
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        <SpotlightItems items={items} variant="banner" current={current} />
      </div>
    </Link>
  );
}

/**
 * The way back from a title or person page to the Spotlight pages that refer to
 * it (DESIGN.md → Feature pages → Spotlight banner). Renders nothing unless one
 * does. At most two banners, side by side from `md`.
 *
 * Synchronous on purpose: it reads the generated snapshot
 * (src/lib/features/links.generated.ts) and never awaits, so it adds no I/O to
 * the ISR render of a detail page.
 */
export function FeatureLinks({ type, id, className }: FeatureLinksProps) {
  const features = getBacklinksFor(type, id);
  if (features.length === 0) return null;
  const alone = features.length === 1;

  return (
    <section
      data-testid="feature-links"
      aria-labelledby="feature-links-heading"
      className={cn(PAGE_PADDING_X, className)}
    >
      {/* The banners say it themselves; the heading is for the page outline. */}
      <h2 id="feature-links-heading" className="sr-only">
        In the spotlight
      </h2>
      <div className={cn("grid gap-3", !alone && "md:grid-cols-2")}>
        {features.map((feature) => (
          <SpotlightBanner key={feature.id} feature={feature} current={{ type, id }} />
        ))}
      </div>
    </section>
  );
}
