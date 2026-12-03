"use client";

import { MediaScroller } from "@/components/features/media/media-scroller";
import { useViewerHistory } from "@/components/features/media/viewer-state";
import type { HomeServiceList } from "./types";
import { PosterTile, ServiceLogo } from "./cards";
import { useViewerDecision } from "./use-viewer-row";
import { visibleForViewer } from "./viewer-filter";
import { JUST_ADDED_SHOW } from "./limits";


/*
 * Just added: the newest films on the three services the render country uses
 * most, five posters a service, grouped by service in one scrolling row (the
 * service named over a hairline spanning its posters, like Coming soon's months),
 * so the posters keep a real size at every width. One of OUR PICKS: the
 * server keeps only films over the quality floor, and after the store hydrates
 * a viewer's watched or disliked films drop out in one pass (`useViewerDecision`,
 * so not when the pointer or focus is already in the section). A service left
 * empty goes; with none left, so does the heading.
 */
export function JustAdded({ lists, pad = "" }: { lists: HomeServiceList[]; pad?: string }) {
  const history = useViewerHistory();
  const { value, sectionProps } = useViewerDecision(
    (h) =>
      lists
        .map((l) => ({ ...l, items: visibleForViewer(l.items, JUST_ADDED_SHOW, h) }))
        .filter((l) => l.items.length > 0),
    history
  );
  const shown = value ?? lists.map((l) => ({ ...l, items: l.items.slice(0, JUST_ADDED_SHOW) }));
  if (shown.length === 0) return null;

  return (
    <div {...sectionProps}>
      <MediaScroller title="Just added" contentPadding={pad} gap="gap-10 md:gap-14">
        {shown.map(({ service, items }) => (
          // From 2000px the three services share the width (posters grow, about 150px at 2560), so no blank band is left.
          <div
            key={service.id}
            role="group"
            aria-label={service.name}
            className="flex-shrink-0 min-[125rem]:min-w-0 min-[125rem]:flex-1"
          >
            <p className="flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-foreground">
              <ServiceLogo name="" logoPath={service.logoPath} />
              {service.name}
            </p>
            <div className="mt-2 h-px bg-border" aria-hidden />
            <ul className="mt-4 flex gap-3 min-[125rem]:grid min-[125rem]:grid-cols-5">
              {items.map((item, i) => (
                <li key={item.id} className="w-[112px] md:w-[132px] min-[125rem]:w-auto min-[125rem]:min-w-0">
                  <PosterTile item={item} track={{ section: "just_added", position: i }} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </MediaScroller>
    </div>
  );
}
