"use client";
/* eslint-disable @next/next/no-img-element -- TMDB art, pre-sized by URL */

/**
 * The title page's Gallery (DESIGN.md → Title pages → Gallery). One strip of 35mm film
 * (the sprocket holes travel with the frames) holding stills, posters or logos;
 * the edge print under each frame gives its number, quality and pixel size,
 * and every frame has a Save button (download, fit as a wallpaper, share).
 * The strip feeds in from the right the first time it scrolls into view.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from "react";
import dynamic from "next/dynamic";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { useAnalytics } from "@/hooks/use-analytics";
import { cn } from "@/lib/utils";
import { prefersReducedMotion, previewSize, shotUrl, textNote } from "./img";
import { galleryCount } from "./gallery-set";
import type { GallerySet, OpenFn, Shot, ShotKind } from "./types";
import { qualityLabel } from "./wallpaper";
import { RoundNav, scrollByItem, useDragScroll } from "./drag-scroll";
import type { SaveTarget } from "./save-sheet";
import styles from "./gallery.module.css";

// The save sheet (Drawer/Dialog + crop + canvas code) loads on the first Save.
const SaveSheet = dynamic(() => import("./save-sheet").then((m) => m.SaveSheet), { ssr: false });

const TABS: { kind: ShotKind; label: string }[] = [
  { kind: "still", label: "Stills" },
  { kind: "poster", label: "Posters" },
  { kind: "logo", label: "Logos" },
];

function listFor(set: GallerySet, kind: ShotKind): Shot[] {
  return kind === "still" ? set.stills : kind === "poster" ? set.posters : set.logos;
}


/** The frame's shape on the strip. */
function frameRatio(shot: Shot): number {
  if (shot.kind === "poster") return 2 / 3;
  if (shot.kind === "logo") return 16 / 9;
  return Math.min(Math.max(shot.ratio, 1.5), 2.4);
}

/** Web Animations API present (absent in some old browsers and in test DOMs). */
function canAnimate(el: HTMLElement): boolean {
  return typeof el.animate === "function";
}

/**
 * First time the section is a third in view: the film slides in from the right
 * and the first frames light up one after another, like a lamp warming. The
 * animations are created paused at their first frame, so the strip waits
 * off-position until it is seen. Reduced motion: no animation.
 */
function useFeedIn(section: RefObject<HTMLElement | null>, film: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const sec = section.current;
    const f = film.current;
    if (!sec || !f || !canAnimate(f) || prefersReducedMotion() || typeof IntersectionObserver === "undefined") return;
    const offset = Math.min((f.parentElement?.clientWidth ?? 800) * 0.6, 640);
    const frames = Array.from(f.querySelectorAll<HTMLElement>("[data-frame-img]")).slice(0, 6);
    const anims = [
      f.animate([{ transform: `translateX(${offset}px)` }, { transform: "translateX(0)" }], {
        duration: 1300,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        fill: "both",
      }),
      ...frames.map((el, i) =>
        el.animate([{ filter: "brightness(0.12)" }, { filter: "brightness(1)" }], {
          duration: 800,
          delay: 260 + i * 110,
          easing: "ease-out",
          fill: "both",
        })
      ),
    ];
    anims.forEach((a) => a.pause());
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        anims.forEach((a) => a.play());
        // Drop the fills once done, so hover styles and later tabs are untouched.
        Promise.all(anims.map((a) => a.finished))
          .then(() => anims.forEach((a) => a.cancel()))
          .catch(() => {});
      },
      { threshold: 0.3 }
    );
    io.observe(sec);
    return () => {
      io.disconnect();
      anims.forEach((a) => a.cancel());
    };
  }, [section, film]);
}

export function FilmReel({
  set,
  onOpen,
  onIntent,
}: {
  set: GallerySet;
  onOpen: OpenFn;
  /** The pointer or focus reached the strip: a good moment to preload the viewer. */
  onIntent?: () => void;
}) {
  const tabs = TABS.filter((t) => listFor(set, t.kind).length > 0);
  const [kind, setKind] = useState<ShotKind>(tabs[0]?.kind ?? "still");
  const shots = listFor(set, kind);
  const [save, setSave] = useState<SaveTarget>(null);
  const [saveUsed, setSaveUsed] = useState(false);
  const { trackAction } = useAnalytics();
  const panelId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const filmRef = useRef<HTMLDivElement>(null);
  const { ref: scrollRef } = useDragScroll<HTMLDivElement>();
  useFeedIn(sectionRef, filmRef);

  // Switching tabs rewinds the strip and slides the new frames in.
  const firstKind = useRef(kind);
  useEffect(() => {
    if (kind === firstKind.current) return;
    firstKind.current = kind;
    scrollRef.current?.scrollTo({ left: 0 });
    const film = filmRef.current;
    if (!film || !canAnimate(film) || prefersReducedMotion()) return;
    film.animate(
      [
        { transform: "translateX(56px)", opacity: 0 },
        { transform: "translateX(0)", opacity: 1 },
      ],
      { duration: 520, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
    );
  }, [kind, scrollRef]);

  const total = galleryCount(set);
  const pickTab = (next: ShotKind) => {
    if (next === kind) return;
    setKind(next);
    trackAction({ action: "gallery_tab", mediaType: set.mediaType, itemId: set.id, metadata: { kind: next } });
  };

  return (
    <section ref={sectionRef} onPointerEnter={onIntent} onFocusCapture={onIntent}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-baseline gap-2">
          <SectionHeading>Gallery</SectionHeading>
          <span className="text-sm text-muted-foreground tabular-nums">{total}</span>
        </div>

        <div role="tablist" aria-label="Image type" className="order-last flex w-full gap-1 rounded-full bg-muted p-1 md:order-none md:mr-auto md:w-auto">
          {tabs.map((t) => {
            const on = t.kind === kind;
            return (
              <button
                key={t.kind}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={panelId}
                onClick={() => pickTab(t.kind)}
                className={cn(
                  "flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors md:h-8 md:flex-none",
                  on ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t.label}
                <span className={cn("text-xs tabular-nums", on ? "text-muted-foreground" : "text-muted-foreground/70")}>
                  {listFor(set, t.kind).length}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <RoundNav label="Previous" onClick={() => scrollByItem(scrollRef.current, -1)} className="hidden md:grid">
            <ChevronLeft className="size-4" />
          </RoundNav>
          <RoundNav label="Next" onClick={() => scrollByItem(scrollRef.current, 1)} className="hidden md:grid">
            <ChevronRight className="size-4" />
          </RoundNav>
          <button
            type="button"
            onClick={() => onOpen({ kind, index: 0, from: null })}
            className="h-10 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground md:h-8"
          >
            View all
          </button>
        </div>
      </div>

      <div ref={scrollRef} className={cn("overflow-x-auto overscroll-x-contain rounded-lg", styles.filmBase, styles.noScrollbar)}>
        <div
          ref={filmRef}
          id={panelId}
          className={cn(styles.filmStrip, "group/strip flex w-max gap-[14px] px-[14px]")}
          role="tabpanel"
          aria-label={`${tabs.find((t) => t.kind === kind)?.label ?? ""}, ${shots.length}`}
        >
          {shots.map((s, i) => (
            <Frame
              key={s.path}
              shot={s}
              index={i}
              title={set.title}
              onOpen={(from) => onOpen({ kind, index: i, from })}
              onSave={() => {
                setSaveUsed(true);
                setSave({ shot: s, index: i });
              }}
            />
          ))}
        </div>
      </div>

      {saveUsed && <SaveSheet target={save} item={set} onClose={() => setSave(null)} />}
    </section>
  );
}

function Frame({
  shot,
  index,
  title,
  onOpen,
  onSave,
}: {
  shot: Shot;
  index: number;
  title: string;
  onOpen: (from: HTMLElement) => void;
  onSave: () => void;
}) {
  const quality = qualityLabel(shot.width, shot.height);
  const logo = shot.kind === "logo";
  const name = shot.kind === "still" ? "still" : shot.kind;

  return (
    <div className="group/frame flex shrink-0 flex-col gap-2">
      <div
        className={cn(
          "relative overflow-hidden rounded-[2px] md:h-[300px]",
          // Phones: a still is shorter so the next frame peeks in; posters stay tall.
          shot.kind === "still" ? "h-[176px]" : "h-[220px]",
          logo && styles.logoPlate
        )}
        style={{ aspectRatio: String(frameRatio(shot)) }}
      >
        <button
          type="button"
          onClick={(e) => onOpen(e.currentTarget)}
          aria-label={`Open ${name} ${index + 1}, ${shot.width} by ${shot.height}`}
          className="absolute inset-0 cursor-zoom-in"
        >
          <img
            data-frame-img
            src={shotUrl(shot, previewSize(shot))}
            alt={`${title}, ${name} ${index + 1}`}
            // Below the fold on every title page: never eager.
            loading="lazy"
            decoding="async"
            draggable={false}
            className={cn(
              // Focus on the frame under the pointer (or keyboard focus): the
              // image eases in a little, like a lens pulling focus. Neighbours stay as they are.
              // Tailwind v4's scale-* sets the standalone `scale` property, not `transform`:
              // the transition must name `scale`, or the zoom jumps in one frame while only
              // the brightness eases (the "jerky" focus, Dec 2026). Both run on the compositor.
              // will-change keeps the image on its own layer for good: frames sit at fractional
              // x (width = height × ratio), and a layer created at hover start and dropped at the
              // end re-rasters the image there, a visible sharpness snap at both ends.
              "transition-[scale,filter] duration-[900ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none",
              "motion-safe:[@media(hover:hover)]:[will-change:scale,filter]",
              "[@media(hover:hover)]:group-hover/frame:scale-[1.045] [@media(hover:hover)]:group-hover/frame:brightness-110",
              "group-has-[:focus-visible]/frame:scale-[1.045] motion-reduce:!scale-100",
              logo ? "absolute inset-[16%] size-[68%] object-contain" : "size-full object-cover"
            )}
          />
        </button>
        {/* Over imagery: always shown on touch, on hover or focus elsewhere. */}
        <button
          type="button"
          onClick={onSave}
          aria-label={`Save ${name} ${index + 1}`}
          title="Download, fit as wallpaper, share"
          className={cn(
            "absolute bottom-2 right-2 grid size-10 place-items-center rounded-full bg-black/65 text-white backdrop-blur-sm transition-[opacity,background-color]",
            "hover:bg-black/85 focus-visible:opacity-100 md:focus-visible:opacity-100",
            "md:opacity-0 md:group-hover/frame:opacity-100 [@media(hover:none)]:opacity-100"
          )}
        >
          <Download className="size-4" />
        </button>
      </div>

      {/* Edge print: frame number, then what the original is. */}
      <p className="flex w-full items-baseline gap-3 overflow-hidden whitespace-nowrap [contain:inline-size] px-0.5 text-[11px] font-semibold leading-none text-white/45 tabular-nums transition-colors duration-500 [@media(hover:hover)]:group-hover/frame:text-white/70">
        <span>{index + 1}</span>
        {quality && <span className="text-white/85">{quality}</span>}
        <span>
          {shot.width}×{shot.height}
        </span>
        {textNote(shot) && <span className={cn(shot.kind === "poster" && "max-md:hidden")}>{textNote(shot)}</span>}
      </p>
    </div>
  );
}
