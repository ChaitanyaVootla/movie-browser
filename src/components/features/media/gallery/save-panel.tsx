"use client";
/* eslint-disable @next/next/no-img-element -- TMDB art, pre-sized by URL */

/**
 * What you can do with one image. Download the original,
 * crop it to fit a screen (this one, or the other kind), hand it to the
 * system share sheet (on a phone: Photos or Wallpapers), or copy its link.
 * Pure content: the reel wraps it in a Drawer or Dialog, the viewer in its
 * own panel.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, Copy, Crop as CropIcon, Download, Loader2, Share2 } from "lucide-react";
import { useAnalytics } from "@/hooks/use-analytics";
import { cn } from "@/lib/utils";
import { downloadName, shotLabel, shotUrl } from "./img";
import type { GallerySet, Shot } from "./types";

/** The title the image belongs to (names the file, tags the analytics event). */
export type SaveItem = Pick<GallerySet, "id" | "mediaType" | "title">;
import {
  buildFile,
  canShareFiles,
  cropAxis,
  cropFor,
  formatBytes,
  originalBytes,
  platform,
  qualityLabel,
  saveFile,
  screenTarget,
  shareFile,
  wallpaperName,
  type Target,
} from "./wallpaper";

type Busy = null | "original" | "crop" | "share" | "copy";
type Done = null | "original" | "crop" | "share" | "copy";

/** A phone (portrait) and a desktop (landscape) to offer besides this screen. */
const PHONE: Target = { w: 1179, h: 2556 };
const DESKTOP: Target = { w: 3840, h: 2160 };

export function SavePanel({ shot, index, item }: { shot: Shot; index: number; item: SaveItem }) {
  const title = item.title;
  const { trackAction } = useAnalytics();
  const [bytes, setBytes] = useState<number | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [done, setDone] = useState<Done>(null);
  const [failed, setFailed] = useState(false);
  const [cropping, setCropping] = useState(false);
  const [targetKind, setTargetKind] = useState<"screen" | "other">("screen");
  const [focus, setFocus] = useState(0.5);
  // Read once on mount (the panel only renders in the browser).
  const [env] = useState(() => {
    const screen = screenTarget();
    const portrait = screen.h > screen.w;
    return { screen, portrait, share: canShareFiles(), os: platform() };
  });

  useEffect(() => {
    let live = true;
    void originalBytes(shot).then((n) => live && setBytes(n));
    return () => {
      live = false;
    };
  }, [shot]);

  const target = targetKind === "screen" ? env.screen : env.portrait ? DESKTOP : PHONE;
  const crop = useMemo(() => cropFor(shot, target, focus), [shot, target, focus]);
  const axis = cropAxis(shot, target);
  const quality = qualityLabel(shot.width, shot.height);
  const ext = (shot.path.split(".").pop() ?? "jpg").toUpperCase();

  const run = async (kind: Exclude<Busy, null>, fn: () => Promise<boolean | void>) => {
    if (busy) return;
    setBusy(kind);
    setFailed(false);
    try {
      const ok = await fn();
      if (ok !== false) {
        const action = kind === "original" ? "gallery_download" : kind === "crop" ? "gallery_wallpaper" : "gallery_share";
        trackAction({
          action,
          mediaType: item.mediaType,
          itemId: item.id,
          metadata: {
            kind: shot.kind,
            via: kind,
            width: kind === "crop" ? crop.outW : shot.width,
            height: kind === "crop" ? crop.outH : shot.height,
          },
        });
        setDone(kind);
        window.setTimeout(() => setDone((d) => (d === kind ? null : d)), 2000);
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  };

  const saveOriginal = () =>
    run("original", async () => saveFile(await buildFile(shot, downloadName(title, shot, index), null)));
  const saveCrop = () =>
    run("crop", async () => saveFile(await buildFile(shot, wallpaperName(title, shot, index, crop), crop)));
  const share = () =>
    run("share", async () => {
      const file = cropping
        ? await buildFile(shot, wallpaperName(title, shot, index, crop), crop)
        : await buildFile(shot, downloadName(title, shot, index), null);
      return shareFile(file, title);
    });
  const copy = () => run("copy", () => navigator.clipboard.writeText(shotUrl(shot, "original")));

  return (
    <div className="flex flex-col gap-4">
      {/* What this image is. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-semibold">{shotLabel(shot)}</span>
        <span className="tabular-nums text-muted-foreground">
          {shot.width} × {shot.height}
        </span>
        {quality && <span className="rounded-full border border-border px-2 py-0.5 text-xs font-semibold">{quality}</span>}
        <span className="text-muted-foreground">{ext}</span>
        {bytes !== null && <span className="tabular-nums text-muted-foreground">{formatBytes(bytes)}</span>}
      </div>

      {!cropping ? (
        <div className="flex flex-col gap-1">
          <Row
            icon={<Download className="size-4" />}
            title="Download original"
            detail={`Full size, ${shot.width} × ${shot.height}`}
            onClick={saveOriginal}
            state={busy === "original" ? "busy" : done === "original" ? "done" : null}
            primary
          />
          {shot.kind !== "logo" && (
          <Row
            icon={<CropIcon className="size-4" />}
            title={env.portrait ? "Fit to this phone" : "Fit to this screen"}
            detail={`Cropped to ${env.screen.w} × ${env.screen.h}, ready as a wallpaper`}
            onClick={() => setCropping(true)}
          />
          )}
          {env.share && (
            <Row
              icon={<Share2 className="size-4" />}
              title="Share image"
              detail={shareHint(env.os)}
              onClick={share}
              state={busy === "share" ? "busy" : done === "share" ? "done" : null}
            />
          )}
          <Row
            icon={<Copy className="size-4" />}
            title="Copy image link"
            detail="Link to the full-size file"
            onClick={copy}
            state={busy === "copy" ? "busy" : done === "copy" ? "done" : null}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div role="radiogroup" aria-label="Wallpaper size" className="flex gap-1 rounded-full bg-muted p-1 text-xs font-semibold">
            {(
              [
                ["screen", env.portrait ? "This phone" : "This screen"],
                ["other", env.portrait ? "Desktop 4K" : "Phone"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={targetKind === k}
                onClick={() => {
                  setTargetKind(k);
                  setFocus(0.5);
                }}
                className={cn(
                  "h-8 flex-1 rounded-full transition-colors",
                  targetKind === k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <CropPreview shot={shot} crop={crop} axis={axis} onFocus={setFocus} />

          <p className="text-xs text-muted-foreground">
            <span className="font-semibold tabular-nums text-foreground">
              {crop.outW} × {crop.outH}
            </span>{" "}
            {crop.sharp
              ? "Sharp at full size."
              : `The image is smaller than ${target.w} × ${target.h}, so it saves at its own size.`}
            {axis && " Drag the frame to choose what stays in."}
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={saveCrop}
              className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground"
            >
              <StateIcon state={busy === "crop" ? "busy" : done === "crop" ? "done" : null} icon={<Download className="size-4" />} />
              {done === "crop" ? "Saved" : "Save wallpaper"}
            </button>
            {env.share && (
              <button
                type="button"
                onClick={share}
                className="flex h-10 items-center justify-center gap-2 rounded-full border border-border px-4 text-sm font-semibold"
              >
                <StateIcon state={busy === "share" ? "busy" : done === "share" ? "done" : null} icon={<Share2 className="size-4" />} />
                Share
              </button>
            )}
          </div>
          {env.share && env.os !== "other" && <p className="text-xs text-muted-foreground">{shareHint(env.os)}</p>}
          <button
            type="button"
            onClick={() => setCropping(false)}
            className="h-10 self-start text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Back to options
          </button>
        </div>
      )}

      {failed && (
        <p role="alert" className="text-xs text-destructive">
          The image couldn&apos;t be loaded. Check your connection and try again.
        </p>
      )}
    </div>
  );
}

function shareHint(os: ReturnType<typeof platform>): string {
  if (os === "ios") return "Tap Save Image, then in Photos choose Use as Wallpaper";
  if (os === "android") return "Pick Photos or Wallpapers, then Set as wallpaper";
  return "Send it to another app";
}

function StateIcon({ state, icon }: { state: "busy" | "done" | null; icon: ReactNode }) {
  if (state === "busy") return <Loader2 className="size-4 animate-spin" />;
  if (state === "done") return <Check className="size-4" />;
  return <>{icon}</>;
}

function Row({
  icon,
  title,
  detail,
  onClick,
  state = null,
  primary,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  onClick: () => void;
  state?: "busy" | "done" | null;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-12 items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted focus-visible:bg-muted"
    >
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full",
          primary ? "bg-primary text-primary-foreground" : "border border-border"
        )}
      >
        <StateIcon state={state} icon={icon} />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{state === "done" ? doneWord(title) : title}</span>
        <span className="block text-xs text-muted-foreground">{detail}</span>
      </span>
    </button>
  );
}

function doneWord(title: string): string {
  if (title.startsWith("Copy")) return "Link copied";
  if (title.startsWith("Share")) return "Shared";
  return "Downloaded";
}

/** The image with the crop window over it; drag (or arrow keys) to move the window. */
function CropPreview({
  shot,
  crop,
  axis,
  onFocus,
}: {
  shot: Shot;
  crop: ReturnType<typeof cropFor>;
  axis: "x" | "y" | null;
  onFocus: (f: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const fw = crop.sw / shot.width;
  const fh = crop.sh / shot.height;

  const focusAt = (clientX: number, clientY: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || !axis) return;
    const f =
      axis === "x"
        ? ((clientX - r.left) / r.width - fw / 2) / Math.max(0.0001, 1 - fw)
        : ((clientY - r.top) / r.height - fh / 2) / Math.max(0.0001, 1 - fh);
    onFocus(Math.min(1, Math.max(0, f)));
  };
  const current = axis === "x" ? crop.sx / Math.max(1, shot.width - crop.sw) : crop.sy / Math.max(1, shot.height - crop.sh);

  return (
    <div
      ref={box}
      role={axis ? "slider" : undefined}
      tabIndex={axis ? 0 : undefined}
      aria-label="Wallpaper position"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(current * 100)}
      onKeyDown={(e) => {
        const back = axis === "x" ? "ArrowLeft" : "ArrowUp";
        const fwd = axis === "x" ? "ArrowRight" : "ArrowDown";
        if (e.key === back || e.key === fwd) {
          e.preventDefault();
          onFocus(Math.min(1, Math.max(0, current + (e.key === fwd ? 0.05 : -0.05))));
        }
      }}
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        focusAt(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => dragging.current && focusAt(e.clientX, e.clientY)}
      onPointerUp={() => (dragging.current = false)}
      className={cn(
        "relative mx-auto touch-none select-none overflow-hidden rounded-md bg-muted",
        axis === "x" ? "cursor-ew-resize" : axis === "y" ? "cursor-ns-resize" : ""
      )}
      // Width from the height cap, clamped to the panel; the ratio sets the height.
      style={{
        aspectRatio: String(shot.width / shot.height),
        width: `min(100%, calc(min(260px, 42dvh) * ${(shot.width / shot.height).toFixed(4)}))`,
      }}
    >
      <img src={shotUrl(shot, "w780")} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />
      {/* The window: everything outside it is dimmed by its own huge shadow. */}
      <div
        aria-hidden
        className="pointer-events-none absolute rounded-[3px] ring-2 ring-white shadow-[0_0_0_9999px_rgba(0,0,0,0.62)]"
        style={{
          left: `${(crop.sx / shot.width) * 100}%`,
          top: `${(crop.sy / shot.height) * 100}%`,
          width: `${fw * 100}%`,
          height: `${fh * 100}%`,
        }}
      />
    </div>
  );
}
