"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useAnalytics } from "@/hooks/use-analytics";
import { useHistoryDismiss } from "@/hooks/use-history-dismiss";
import { MediaScroller } from "./media-scroller";

/** Minimal image type for gallery (supports both full TMDBImage and light PersonProfileImage) */
interface GalleryImage {
  file_path: string;
  aspect_ratio: number;
  width: number;
  height: number;
}

interface ImageGalleryProps {
  images: GalleryImage[];
  title?: string;
  className?: string;
  maxVisible?: number;
}

const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";
const SWIPE_THRESHOLD = 50; // Minimum distance for swipe

export function ImageGallery({
  images,
  title = "Gallery",
  className,
  maxVisible = 12,
}: ImageGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const thumbnailsRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const lightboxRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const { trackAction } = useAnalytics();

  const handleOpen = useCallback(
    (index: number) => {
      setSelectedIndex(index);
      trackAction({
        action: "gallery_open",
        metadata: { imageIndex: index, totalImages: images.length },
      });
    },
    [images.length, trackAction]
  );

  const visibleImages = images.slice(0, maxVisible);
  const selectedImage = selectedIndex !== null ? images[selectedIndex] : null;
  const isOpen = selectedIndex !== null;

  const goToPrevious = useCallback(() => {
    if (selectedIndex === null) return;
    setSelectedIndex(selectedIndex === 0 ? images.length - 1 : selectedIndex - 1);
    trackAction({
      action: "gallery_nav",
      metadata: { direction: "prev", totalImages: images.length },
    });
  }, [selectedIndex, images.length, trackAction]);

  const goToNext = useCallback(() => {
    if (selectedIndex === null) return;
    setSelectedIndex(selectedIndex === images.length - 1 ? 0 : selectedIndex + 1);
    trackAction({
      action: "gallery_nav",
      metadata: { direction: "next", totalImages: images.length },
    });
  }, [selectedIndex, images.length, trackAction]);

  const handleClose = useCallback(() => {
    setSelectedIndex(null);
  }, []);

  // Mobile Back closes the lightbox instead of navigating the page behind it
  // (pwa-mobile.md: every overlay routes through useHistoryDismiss).
  useHistoryDismiss(isOpen, handleClose);

  // Focus moves into the lightbox on open and back to the opener on close, so
  // keyboard users aren't left focused on a thumbnail hidden behind it.
  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();
    return () => opener?.focus?.();
  }, [isOpen]);

  // Touch swipe handlers for lightbox
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  }, []);

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      if (!touchStartRef.current) return;

      const touchEnd = {
        x: e.changedTouches[0].clientX,
        y: e.changedTouches[0].clientY,
      };

      const dx = touchEnd.x - touchStartRef.current.x;
      const dy = touchEnd.y - touchStartRef.current.y;

      // Only trigger swipe if horizontal movement is greater than vertical
      // and exceeds threshold
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > SWIPE_THRESHOLD) {
        if (dx > 0) {
          goToPrevious(); // Swipe right = previous
        } else {
          goToNext(); // Swipe left = next
        }
      }

      touchStartRef.current = null;
    },
    [goToPrevious, goToNext]
  );

  // Scroll thumbnail into view when selected
  useEffect(() => {
    if (selectedIndex !== null && thumbnailsRef.current) {
      const thumbnail = thumbnailsRef.current.children[selectedIndex] as HTMLElement;
      if (thumbnail) {
        thumbnail.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      }
    }
  }, [selectedIndex]);

  // Handle keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") goToPrevious();
      if (e.key === "ArrowRight") goToNext();
      if (e.key === "Escape") handleClose();
      // Trap Tab inside the lightbox (it is aria-modal; the page behind is
      // scroll-locked and covered, so focus must not wander into it).
      if (e.key === "Tab" && lightboxRef.current) {
        const focusables = Array.from(
          lightboxRef.current.querySelectorAll<HTMLElement>("button:not([disabled])")
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (e.shiftKey && (active === first || !lightboxRef.current.contains(active))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (active === last || !lightboxRef.current.contains(active))) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, goToPrevious, goToNext, handleClose]);

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!images?.length) return null;

  return (
    <div className={cn("space-y-4", className)}>
      {/* Gallery with unified scroller */}
      <MediaScroller
        title={
          <div className="flex items-center gap-2">
            <span>{title}</span>
            {images.length > maxVisible && (
              <span className="text-sm text-muted-foreground font-normal">
                ({images.length} images)
              </span>
            )}
          </div>
        }
        titleIcon={<ImageIcon className="h-5 w-5 text-brand" />}
        gap="gap-3"
      >
        {visibleImages.map((image, index) => {
          const aspectRatio = image.aspect_ratio || 1.78;
          // Portraits (a person's photos) get a taller row: at 160px a 2:3
          // photo is 107px wide, so twelve of them ended at ~1340px of a
          // 2174px screen. Stills keep 160px (twelve already overflow).
          const portrait = aspectRatio < 1;
          const height = portrait ? 240 : 160;
          const width = Math.min(aspectRatio * height, 300);
          // A size near the tile (2x for retina), not w780 for a 107px photo.
          const size = portrait ? "h632" : "w780";

          return (
            <button
              key={image.file_path}
              onClick={() => handleOpen(index)}
              className="group relative flex-shrink-0 rounded-lg cursor-pointer transition-all duration-200 hover:z-10"
            >
              <div
                className="relative overflow-hidden rounded-lg ring-1 ring-white/10 group-hover:ring-2 group-hover:ring-brand/60 transition-all duration-200"
                style={{ height: `${height}px`, width: `${width}px` }}
              >
                <Image
                  src={`${TMDB_IMAGE_BASE}/${size}${image.file_path}`}
                  alt={`Gallery image ${index + 1}`}
                  fill
                  className="object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                  sizes="300px"
                  unoptimized
                />
              </div>
            </button>
          );
        })}
        {images.length > maxVisible && (
          <button
            onClick={() => handleOpen(maxVisible)}
            className="flex-shrink-0 flex items-center justify-center rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer"
            style={{
              height: (visibleImages[0]?.aspect_ratio ?? 1.78) < 1 ? "240px" : "160px",
              width: "160px",
            }}
          >
            <div className="text-center">
              <span className="text-2xl font-bold text-muted-foreground">
                +{images.length - maxVisible}
              </span>
              <p className="text-xs text-muted-foreground mt-1">more</p>
            </div>
          </button>
        )}
      </MediaScroller>

      {/* Lightbox Modal - Custom full screen overlay */}
      {isOpen && (
        <div
          ref={lightboxRef}
          role="dialog"
          aria-modal="true"
          aria-label={`${title} — image ${selectedIndex + 1} of ${images.length}`}
          className="fixed inset-0 z-50 bg-black touch-pan-y"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Close button */}
          <Button
            ref={closeButtonRef}
            variant="ghost"
            size="icon"
            className="absolute right-4 top-4 z-50 rounded-full bg-white/10 hover:bg-white/20 text-white h-10 w-10"
            onClick={handleClose}
            aria-label="Close gallery"
          >
            <X className="h-5 w-5" />
          </Button>

          {/* Navigation arrows - hidden on mobile */}
          <Button
            variant="ghost"
            size="icon"
            className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 z-50 rounded-full bg-white/10 hover:bg-white/20 text-white h-12 w-12"
            onClick={goToPrevious}
            aria-label="Previous image"
          >
            <ChevronLeft className="h-7 w-7" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 z-50 rounded-full bg-white/10 hover:bg-white/20 text-white h-12 w-12"
            onClick={goToNext}
            aria-label="Next image"
          >
            <ChevronRight className="h-7 w-7" />
          </Button>

          {/* Counter - positioned at top center */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 text-white/90 text-sm bg-white/10 px-4 py-1.5 rounded-full">
            {selectedIndex + 1} / {images.length}
          </div>

          {/* Main content area */}
          <div className="flex flex-col h-full">
            {/* Main image - takes most of the space */}
            <div className="flex-1 flex items-center justify-center p-4 pt-16 pb-4">
              {selectedImage && (
                // eslint-disable-next-line @next/next/no-img-element -- Lightbox requires native img for full-res external TMDB images
                <img
                  src={`${TMDB_IMAGE_BASE}/original${selectedImage.file_path}`}
                  alt={`Gallery image ${selectedIndex + 1}`}
                  className="max-w-full max-h-full object-contain select-none pointer-events-none"
                  style={{ maxHeight: "calc(100dvh - 160px)" }}
                  draggable={false}
                  onError={(e) => {
                    // Fallback to w780 quality if original fails
                    const img = e.currentTarget;
                    const fallback = `${TMDB_IMAGE_BASE}/w780${selectedImage.file_path}`;
                    if (img.src !== fallback) {
                      img.src = fallback;
                    }
                  }}
                />
              )}
            </div>

            {/* Thumbnail strip at bottom */}
            <div className="h-[100px] bg-black/60 backdrop-blur-sm border-t border-white/10 flex-shrink-0">
              <ScrollArea className="h-full w-full">
                <div ref={thumbnailsRef} className="flex gap-2 px-4 py-2 h-full items-center">
                  {images.map((image, index) => {
                    const thumbWidth = Math.min((image.aspect_ratio || 1.78) * 60, 110);
                    return (
                      <button
                        key={image.file_path}
                        onClick={() => setSelectedIndex(index)}
                        aria-label={`Show image ${index + 1}`}
                        aria-current={selectedIndex === index ? "true" : undefined}
                        className={cn(
                          "relative flex-shrink-0 h-[60px] rounded overflow-hidden transition-all",
                          selectedIndex === index
                            ? "ring-2 ring-brand opacity-100 scale-105"
                            : "opacity-40 hover:opacity-70"
                        )}
                        style={{ width: `${thumbWidth}px` }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- Thumbnails use external TMDB images */}
                        <img
                          src={`${TMDB_IMAGE_BASE}/w185${image.file_path}`}
                          alt={`Thumbnail ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
                <ScrollBar orientation="horizontal" className="invisible" />
              </ScrollArea>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
