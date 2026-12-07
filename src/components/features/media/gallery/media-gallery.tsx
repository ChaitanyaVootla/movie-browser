"use client";

/**
 * The Gallery section of the movie and series pages: the film reel, and the
 * full-screen viewer it opens. The page builds `set` on the server
 * (`gallerySetFromDetail`); nothing here is per-viewer, so the HTML stays
 * cacheable (ISR). The viewer is a separate chunk, fetched when the pointer or
 * focus first reaches the strip, so the first open is not kept waiting.
 */
import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { useAnalytics } from "@/hooks/use-analytics";
import { PAGE_PADDING_X } from "@/lib/design";
import { cn } from "@/lib/utils";
import { FilmReel } from "./film-reel";
import { galleryCount } from "./gallery-set";
import type { GallerySet, OpenRequest, ShotKind } from "./types";

const loadViewer = () => import("./viewer").then((m) => m.GalleryViewer);
const GalleryViewer = dynamic(loadViewer, { ssr: false });

let viewerRequested = false;
function preloadViewer() {
  if (viewerRequested) return;
  viewerRequested = true;
  void loadViewer();
}

export function MediaGallery({ set, className }: { set: GallerySet; className?: string }) {
  const [request, setRequest] = useState<OpenRequest | null>(null);
  const { trackAction } = useAnalytics();
  const total = galleryCount(set);

  const open = useCallback(
    (r: OpenRequest) => {
      setRequest(r);
      trackAction({
        action: "gallery_open",
        mediaType: set.mediaType,
        itemId: set.id,
        metadata: { kind: r.kind, imageIndex: r.index, totalImages: total },
      });
    },
    [set.mediaType, set.id, total, trackAction]
  );
  const close = useCallback(() => setRequest(null), []);
  const navigated = useCallback(
    (to: { kind: ShotKind; index: number; dir: number }) =>
      trackAction({
        action: "gallery_nav",
        mediaType: set.mediaType,
        itemId: set.id,
        metadata: { kind: to.kind, direction: to.dir < 0 ? "prev" : "next", totalImages: total },
      }),
    [set.mediaType, set.id, total, trackAction]
  );

  if (total === 0) return null;
  return (
    <div className={cn(PAGE_PADDING_X, className)}>
      <FilmReel set={set} onOpen={open} onIntent={preloadViewer} />
      {request && <GalleryViewer set={set} request={request} onClose={close} onNavigate={navigated} />}
    </div>
  );
}
