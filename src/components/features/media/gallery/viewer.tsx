"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Moon,
  Pause,
  Play,
  Sun,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useHistoryDismiss } from "@/hooks/use-history-dismiss";
import {
  downloadName,
  downloadShot,
  fitShot,
  prefersReducedMotion,
  previewSize,
  shotLabel,
  textNote,
  shotUrl,
} from "./img";
import type { GallerySet, OpenRequest, Shot, ShotKind } from "./types";
import { SavePanel } from "./save-panel";
import { Ambient, Filmstrip, StageShot, ViewerButton } from "./viewer-parts";
import { slideAnimations, warmImage, whenDecoded } from "./slide-transition";
import styles from "./gallery.module.css";

const SLIDE_MS = 5000;
const KINDS: { kind: ShotKind; label: string }[] = [
  { kind: "still", label: "Stills" },
  { kind: "poster", label: "Posters" },
  { kind: "logo", label: "Logos" },
];

interface View {
  kind: ShotKind;
  index: number;
  /** +1 next, -1 previous, 0 a jump (tab or filmstrip far away). */
  dir: number;
  serial: number;
}

type Zoom = { scale: number; ox: number; oy: number } | null;

function listOf(set: GallerySet, kind: ShotKind): Shot[] {
  return kind === "still" ? set.stills : kind === "poster" ? set.posters : set.logos;
}

export function GalleryViewer({
  set,
  request,
  onClose,
  onNavigate,
}: {
  set: GallerySet;
  request: OpenRequest;
  onClose: () => void;
  /** Called after each move to another image (analytics). */
  onNavigate?: (to: { kind: ShotKind; index: number; dir: number }) => void;
}) {
  const [view, setView] = useState<View>({ kind: request.kind, index: request.index, dir: 0, serial: 0 });
  // The image on its way out. `id` is the serial it was shown under, so its layer keeps
  // the same React key (and DOM node, decoded pixels, drag offset) while it leaves.
  const [prev, setPrev] = useState<{ shot: Shot; id: number; serial: number } | null>(null);
  const [stage, setStage] = useState<{ w: number; h: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState<Zoom>(null);
  const [plate, setPlate] = useState<"dark" | "light">("dark");
  const [dl, setDl] = useState<"idle" | "busy" | "done">("idle");
  const [closing, setClosing] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const savePanelRef = useRef<HTMLDivElement>(null);
  useHistoryDismiss(saveOpen, () => setSaveOpen(false));
  useEffect(() => {
    if (saveOpen) savePanelRef.current?.querySelector<HTMLElement>("button")?.focus();
  }, [saveOpen]);

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  // One layer per shown image, keyed by the serial it arrived under.
  const layersRef = useRef(new Map<number, HTMLDivElement>());
  const layerRef = useCallback(
    (id: number) => (el: HTMLDivElement | null) => {
      if (el) layersRef.current.set(id, el);
      else layersRef.current.delete(id);
    },
    []
  );
  const slideAnimsRef = useRef<Animation[]>([]);
  /** Px the current layer was dragged by a finger when a swipe let go (read by the next slide). */
  const dragXRef = useRef(0);
  const shotRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openedRef = useRef(false);

  const shots = listOf(set, view.kind);
  const shot = shots[view.index] ?? shots[0];
  const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const box = stage && shot ? fitShot(plateFor(shot), stage, dpr) : null;

  // --- close, with Back on phones (pwa-mobile.md) --------------------------
  const close = useCallback(() => {
    if (closing) return;
    setClosing(true);
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) {
      onClose();
      return;
    }
    root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: "ease-in", fill: "forwards" });
    shotRef.current?.animate([{ transform: "scale(1)" }, { transform: "scale(0.94)" }], {
      duration: 200,
      easing: "ease-in",
      fill: "forwards",
    });
    window.setTimeout(onClose, 190);
  }, [closing, onClose]);

  useHistoryDismiss(true, close);

  // --- navigation ----------------------------------------------------------
  const go = useCallback(
    (to: { kind?: ShotKind; index: number; dir: number }) => {
      const kind = to.kind ?? view.kind;
      const list = listOf(set, kind);
      if (list.length === 0) return;
      const index = ((to.index % list.length) + list.length) % list.length;
      if (kind === view.kind && index === view.index) return;
      // A move during a move: land the running one first, so no half-revealed
      // image jumps back into view as the new outgoing one.
      for (const a of slideAnimsRef.current) a.finish();
      slideAnimsRef.current = [];
      setZoom(null);
      const leaving = listOf(set, view.kind)[view.index];
      const serial = view.serial + 1;
      setPrev(leaving ? { shot: leaving, id: view.serial, serial } : null);
      setView({ kind, index, dir: to.dir, serial });
      onNavigate?.({ kind, index, dir: to.dir });
    },
    [set, view, onNavigate]
  );
  const next = useCallback(() => go({ index: view.index + 1, dir: 1 }), [go, view.index]);
  const previous = useCallback(() => go({ index: view.index - 1, dir: -1 }), [go, view.index]);

  // --- stage size ------------------------------------------------------------
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setStage({ w: Math.max(0, r.width - 32), h: Math.max(0, r.height - 16) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // --- open: grow out of the tile that was clicked ----------------------------
  useLayoutEffect(() => {
    if (openedRef.current || !box || !shotRef.current) return;
    openedRef.current = true;
    const root = rootRef.current;
    const reduce = prefersReducedMotion();
    root?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduce ? 1 : 260, easing: "ease-out" });
    const from = request.from?.getBoundingClientRect();
    if (!from || reduce || from.width === 0) return;
    const to = shotRef.current.getBoundingClientRect();
    const s = from.width / to.width;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    shotRef.current.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${s})`, borderRadius: "8px" },
        { transform: "translate(0, 0) scale(1)", borderRadius: "6px" },
      ],
      { duration: 520, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );
  }, [box, request.from]);

  // --- slide transition: the new image wipes in from the side it came from ---
  // Runs before paint, so the first frame already shows the incoming layer closed and
  // the outgoing one where it was; both start once the incoming image is decoded.
  const prevId = prev?.id;
  useLayoutEffect(() => {
    if (view.serial === 0) return;
    const incoming = layersRef.current.get(view.serial) ?? null;
    const outgoing = prevId === undefined ? null : (layersRef.current.get(prevId) ?? null);
    const dragX = dragXRef.current;
    dragXRef.current = 0;
    const anims = slideAnimations({ incoming, outgoing, dir: view.dir, dragX, reduce: prefersReducedMotion() });
    slideAnimsRef.current = anims;
    const serial = view.serial;
    const leave = outgoing ? anims[anims.length - 1] : null;
    if (leave) leave.onfinish = () => setPrev((p) => (p && p.serial === serial ? null : p));
    let live = true;
    void whenDecoded(incoming?.querySelector<HTMLImageElement>("img[data-stage-preview]")).then(() => {
      if (live) for (const a of anims) if (a.playState === "paused") a.play();
    });
    return () => {
      live = false;
    };
    // One go() sets view.serial and prev together; prevId needs no run of its own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.serial]);

  // --- keyboard, focus, scroll lock ---------------------------------------------
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  const toggleZoom = useCallback(
    (point?: { x: number; y: number }) => {
      if (!shot || !box) return;
      setPlaying(false);
      setZoom((z) => {
        if (z) return null;
        const natural = shot.width / dpr;
        const scale = Math.min(4, Math.max(1.75, natural / box.w));
        const rect = shotRef.current?.getBoundingClientRect();
        const ox = point && rect ? ((point.x - rect.left) / rect.width) * 100 : 50;
        const oy = point && rect ? ((point.y - rect.top) / rect.height) * 100 : 50;
        return { scale, ox: clamp(ox), oy: clamp(oy) };
      });
    },
    [shot, box, dpr]
  );

  const download = useCallback(async () => {
    if (!shot || dl === "busy") return;
    setDl("busy");
    await downloadShot(shot, downloadName(set.title, shot, view.index));
    setDl("done");
    window.setTimeout(() => setDl("idle"), 1800);
  }, [shot, dl, set.title, view.index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // The save panel owns the keyboard while it is open.
      if (saveOpen) {
        if (e.key === "Escape") setSaveOpen(false);
        else if (e.key === "Tab" && savePanelRef.current) trapTab(e, savePanelRef.current);
        return;
      }
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") previous();
      else if (e.key === "Home") go({ index: 0, dir: -1 });
      else if (e.key === "End") go({ index: shots.length - 1, dir: 1 });
      else if (e.key === "Escape") {
        if (zoom) setZoom(null);
        else close();
      } else if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === "z" || e.key === "Z") toggleZoom();
      else if (e.key === "d" || e.key === "D") void download();
      else if (e.key === "Tab" && rootRef.current) trapTab(e, rootRef.current);
      else return;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, previous, go, shots.length, zoom, close, toggleZoom, download, saveOpen]);

  // Warm (fetch and decode) the neighbours so the next wipe has pixels at once.
  useEffect(() => {
    for (const d of [1, -1]) {
      const s = shots[(view.index + d + shots.length) % shots.length];
      if (s) warmImage(shotUrl(s, previewSize(s)));
    }
    const n = shots[(view.index + 1) % shots.length];
    if (n) new Image().src = shotUrl(n, "original");
  }, [shots, view.index]);

  // --- pointer: zoom-pan with the mouse, swipe / swipe-down / double-tap on touch
  const touch = useRef<{ x: number; y: number; t: number; mode: "x" | "down" | "pan" | null; z: Zoom } | null>(
    null
  );
  const lastTap = useRef(0);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return;
    touch.current = { x: e.clientX, y: e.clientY, t: performance.now(), mode: null, z: zoom };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch") {
      if (zoom && shotRef.current) {
        const r = stageRef.current?.getBoundingClientRect();
        if (!r) return;
        setZoom({ ...zoom, ox: clamp(((e.clientX - r.left) / r.width) * 100), oy: clamp(((e.clientY - r.top) / r.height) * 100) });
      }
      return;
    }
    const t = touch.current;
    if (!t) return;
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    if (!t.mode && Math.hypot(dx, dy) > 8) {
      t.mode = zoom ? "pan" : Math.abs(dx) > Math.abs(dy) ? "x" : dy > 0 ? "down" : null;
    }
    const cur = layersRef.current.get(view.serial);
    if (t.mode === "x" && cur) {
      cur.style.transform = `translateX(${dx}px)`;
    } else if (t.mode === "down" && cur && rootRef.current) {
      cur.style.transform = `translateY(${dy}px) scale(${1 - Math.min(dy, 400) / 1600})`;
      rootRef.current.style.backgroundColor = `rgb(0 0 0 / ${1 - Math.min(dy, 400) / 500})`;
    } else if (t.mode === "pan" && t.z) {
      setZoom({ ...t.z, ox: clamp(t.z.ox - dx / 4), oy: clamp(t.z.oy - dy / 4) });
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return;
    const t = touch.current;
    touch.current = null;
    if (!t) return;
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    const layer = layersRef.current.get(view.serial);
    const reset = () => {
      if (layer) {
        layer.animate([{ transform: layer.style.transform || "none" }, { transform: "none" }], {
          duration: 220,
          easing: "ease-out",
        });
        layer.style.transform = "";
      }
      if (rootRef.current) rootRef.current.style.backgroundColor = "";
    };
    if (t.mode === "x") {
      const fast = Math.abs(dx) / (performance.now() - t.t) > 0.5;
      if (shots.length > 1 && (Math.abs(dx) > 70 || (fast && Math.abs(dx) > 24))) {
        // The dragged image leaves from where the finger let go, not from the centre.
        dragXRef.current = dx;
        (dx < 0 ? next : previous)();
      } else reset();
    } else if (t.mode === "down") {
      if (dy > 110) close();
      else reset();
    } else if (!t.mode) {
      const now = performance.now();
      if (now - lastTap.current < 280) {
        toggleZoom({ x: e.clientX, y: e.clientY });
        lastTap.current = 0;
      } else lastTap.current = now;
    }
  };

  const onStageClick = (e: React.MouseEvent) => {
    if ((e.nativeEvent as PointerEvent).pointerType === "touch") return;
    const onShot = shotRef.current?.contains(e.target as Node);
    if (onShot || zoom) toggleZoom({ x: e.clientX, y: e.clientY });
    else close();
  };

  if (!shot) return null;
  const label = `${shotLabel(shot)} ${view.index + 1} of ${shots.length}`;

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${set.title}: ${label}`}
      className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-black text-white"
    >
      {/* Ambilight: the current image, blurred, lit behind everything. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <Ambient src={view.kind !== "logo" ? shotUrl(shot, "w300") : null} />
        <div className="absolute inset-0 bg-black/45" />
      </div>

      {/* Top bar */}
      <div className="relative z-10 flex items-center gap-2 px-2 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)] md:gap-4 md:px-4">
        <div className="hidden min-w-0 md:block">
          <p className="truncate text-sm font-semibold">{set.title}</p>
          <p className="text-xs text-white/60 tabular-nums">{set.year}</p>
        </div>
        <div role="tablist" aria-label="Image type" className="flex items-center gap-1 rounded-full bg-white/10 p-1 md:ml-4">
          {KINDS.map(({ kind, label: name }) => {
            const count = listOf(set, kind).length;
            if (count === 0) return null;
            const on = kind === view.kind;
            return (
              <button
                key={kind}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => go({ kind, index: 0, dir: 0 })}
                className={cn(
                  "h-8 rounded-full px-3 text-xs font-semibold transition-colors",
                  on ? "bg-white text-black" : "text-white/75 hover:text-white"
                )}
              >
                {name} <span className={cn("tabular-nums max-sm:hidden", on ? "text-black/55" : "text-white/45")}>{count}</span>
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-0.5 md:gap-1">
          <p className="mr-2 hidden text-xs text-white/60 tabular-nums lg:block">
            {shot.width} × {shot.height}
            {textNote(shot) && <span className="ml-2 text-white/80">{textNote(shot)}</span>}
          </p>
          <p className="mr-1 whitespace-nowrap text-sm font-semibold tabular-nums" aria-live="polite">
            {view.index + 1}
            <span className="text-white/45"> / {shots.length}</span>
          </p>
          {shots.length > 1 && (
            <ViewerButton label={playing ? "Pause slideshow" : "Play slideshow"} shortcut="Space" onClick={() => setPlaying((p) => !p)} active={playing}>
              {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            </ViewerButton>
          )}
          {view.kind === "logo" && (
            <ViewerButton
              label={plate === "light" ? "Show on dark" : "Show on light"}
              onClick={() => setPlate((p) => (p === "light" ? "dark" : "light"))}
            >
              {plate === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}
            </ViewerButton>
          )}
          <ViewerButton label={zoom ? "Fit to screen" : "Zoom to full size"} shortcut="Z" onClick={() => toggleZoom()} active={!!zoom} className="hidden md:grid">
            {zoom ? <ZoomOut className="size-4" /> : <ZoomIn className="size-4" />}
          </ViewerButton>
          <ViewerButton label={dl === "done" ? "Saved" : "Save options"} shortcut="D downloads the original" onClick={() => setSaveOpen((o) => !o)} active={saveOpen}>
            {dl === "busy" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : dl === "done" ? (
              <Check className="size-4" />
            ) : (
              <Download className="size-4" />
            )}
          </ViewerButton>
          <ViewerButton ref={closeRef} label="Close" shortcut="Esc" onClick={close}>
            <X className="size-5" />
          </ViewerButton>
        </div>
      </div>

      {/* Stage */}
      <div
        ref={stageRef}
        className={cn("relative z-0 min-h-0 flex-1 touch-none select-none", zoom ? "cursor-zoom-out" : "cursor-default")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (touch.current = null)}
        onClick={onStageClick}
      >
        {/* One key per shown image, kept while it leaves: the leaving layer is the very
            node that was on screen (no remount, no reload, no jump back to the centre). */}
        {prev && box && stage && (
          <div key={`l${prev.id}`} ref={layerRef(prev.id)} aria-hidden className="absolute inset-0 grid place-items-center">
            <div>
              <StageShot shot={prev.shot} box={fitShot(plateFor(prev.shot), stage, dpr)} alt="" zoom={null} plate={plate} />
            </div>
          </div>
        )}
        {box && (
          <div key={`l${view.serial}`} ref={layerRef(view.serial)} className="absolute inset-0 grid place-items-center">
            <div className={cn(!zoom && "cursor-zoom-in")}>
              <StageShot ref={shotRef} shot={shot} box={box} alt={`${set.title}, ${label}`} zoom={zoom} plate={plate} />
            </div>
          </div>
        )}

        {/* Edge zones: the whole side is the target, the chevron shows on hover. */}
        {shots.length > 1 && !zoom && (
          <>
            <EdgeZone side="left" onClick={previous} />
            <EdgeZone side="right" onClick={next} />
          </>
        )}
      </div>

      {/* Slideshow progress: the section's one brand mark. */}
      <div className="relative z-10 h-0.5 bg-white/10">
        {playing && (
          <div
            key={`${view.kind}-${view.index}`}
            className={cn("absolute inset-0 bg-brand", styles.progress, zoom && styles.paused)}
            style={{ ["--slide-ms" as string]: `${SLIDE_MS}ms` }}
            onAnimationEnd={next}
          />
        )}
      </div>

      {saveOpen && (
        <>
          {/* A tap outside closes the panel, not the viewer. */}
          <div aria-hidden className="absolute inset-0 z-20" onClick={() => setSaveOpen(false)} />
          <div
            ref={savePanelRef}
            role="dialog"
            aria-label="Save image"
            className={cn(
              "absolute z-30 border border-white/10 bg-popover p-4 text-popover-foreground shadow-2xl",
              "max-md:inset-x-0 max-md:bottom-0 max-md:max-h-[85dvh] max-md:overflow-y-auto max-md:rounded-t-xl max-md:pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]",
              "md:right-3 md:top-16 md:w-[380px] md:rounded-xl"
            )}
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="text-base font-semibold">Save image</p>
              <button
                type="button"
                aria-label="Close save options"
                onClick={() => setSaveOpen(false)}
                className="grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground md:size-8"
              >
                <X className="size-4" />
              </button>
            </div>
            <SavePanel key={shot.path} shot={shot} index={view.index} item={set} />
          </div>
        </>
      )}

      <div className="relative z-10 pb-[env(safe-area-inset-bottom,0px)]">
        <Filmstrip shots={shots} kind={view.kind} index={view.index} onPick={(i) => go({ index: i, dir: i > view.index ? 1 : -1 })} />
      </div>
    </div>
  );
}

function EdgeZone({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={side === "left" ? "Previous image" : "Next image"}
      title={side === "left" ? "Previous (←)" : "Next (→)"}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={cn(
        "group absolute inset-y-0 z-10 hidden w-[14%] max-w-48 items-center md:flex",
        side === "left" ? "left-0 justify-start pl-4" : "right-0 justify-end pr-4",
        side === "left" ? "cursor-w-resize" : "cursor-e-resize"
      )}
    >
      <span className="grid size-12 place-items-center rounded-full bg-black/40 text-white opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
        {side === "left" ? <ChevronLeft className="size-6" /> : <ChevronRight className="size-6" />}
      </span>
    </button>
  );
}

/** A logo gets a 2:1 plate sized from its own width, so wide and tall logos sit alike. */
function plateFor(shot: Shot): Shot {
  if (shot.kind !== "logo") return shot;
  const width = Math.max(shot.width, 1200);
  return { ...shot, ratio: 2, width, height: width / 2 };
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, n));
}

function trapTab(e: KeyboardEvent, root: HTMLElement) {
  const items = Array.from(root.querySelectorAll<HTMLElement>("button:not([disabled])")).filter(
    (el) => el.offsetParent !== null
  );
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (e.shiftKey && (active === first || !root.contains(active))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (active === last || !root.contains(active))) {
    e.preventDefault();
    first.focus();
  }
}
