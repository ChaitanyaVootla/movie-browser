"use client";

import { CalendarDays, Ticket } from "lucide-react";
import { cn } from "@/lib/utils";
import { useMounted } from "@/hooks/use-mounted";
import { useToday } from "@/hooks/use-today";
import { useUserStore, selectCountryOverride } from "@/stores/user";
import { getReleaseInfo, type ReleaseInfo, type ReleaseMediaType } from "@/lib/release-state";

/**
 * Release-state pills (DESIGN.md → Components → Release state). They sit over
 * hero imagery, so they use the over-imagery white/black recipe of the ratings
 * bar. Neutral on purpose: not being out yet is information, not a warning.
 *
 * Everything here derives from today's date through `useToday`: `ssrDay` is the
 * day the server rendered the page (cached HTML and hydration agree on it), and
 * after mount the viewer's own day takes over. See `src/hooks/use-today.ts`.
 */

/** The ratings-bar shell (`RatingsBar size="md"`), so the slot keeps its shape. */
const HERO_PILL =
  "inline-flex h-8 items-center gap-1.5 rounded-full border border-white/10 bg-black/50 px-3 text-xs font-medium text-white/90 backdrop-blur-sm";

/**
 * The country cached pages are rendered for (`SSR_RENDER_COUNTRY` in
 * `@/server/utils`, a server-only module). The viewer's own country replaces it
 * after mount.
 */
const SSR_COUNTRY = "IN";

export interface ReleaseProps {
  mediaType: ReleaseMediaType;
  /** `release_date` (movie) or `first_air_date` (series). */
  date?: string | null;
  /** TMDB status, when the caller has it. */
  status?: string | null;
  /** The day the server rendered this page ("YYYY-MM-DD"); omit in client-only trees. */
  ssrDay?: string | null;
  /** Whether any watch option is known; leave undefined when the caller has no watch data. */
  hasWatchOptions?: boolean | null;
  /** TMDB release types known for the film (may be partial). */
  releaseTypes?: readonly number[] | null;
  /** Earliest digital / physical / TV release known for the film. */
  homeReleaseDate?: string | null;
  /** Countries where JustWatch lists a cinema offer for the film. */
  cinemaCountries?: readonly string[] | null;
}

/**
 * Whether JustWatch lists a cinema offer in the viewer's country: the country
 * the page was rendered for until mount, then the viewer's own (the geo-detected
 * or chosen `countryOverride`), so the server HTML and hydration agree.
 */
function useCinemaListed(cinemaCountries: readonly string[] | null | undefined): boolean {
  const mounted = useMounted();
  const override = useUserStore(selectCountryOverride);
  const country = ((mounted && override) || SSR_COUNTRY).toUpperCase();
  return !!cinemaCountries?.includes(country);
}

/** The release info for a title (nothing date-relative before the day is known). */
export function useReleaseInfo({ ssrDay, cinemaCountries, ...input }: ReleaseProps): ReleaseInfo {
  const today = useToday(ssrDay);
  const cinemaListed = useCinemaListed(cinemaCountries);
  return getReleaseInfo({ ...input, cinemaListed }, today);
}

/**
 * The pill itself. `unreleased` goes where the ratings would be ("Coming Dec
 * 16", "Not released yet"); `theaters` goes where the watch options would be.
 */
export function ReleasePill({
  kind,
  children,
  title,
  className,
}: {
  kind: "unreleased" | "theaters";
  children: React.ReactNode;
  title?: string | null;
  className?: string;
}) {
  const Icon = kind === "theaters" ? Ticket : CalendarDays;
  return (
    <span
      data-testid={kind === "theaters" ? "in-theaters-pill" : "unreleased-pill"}
      className={cn(HERO_PILL, className)}
      title={title ?? undefined}
    >
      <Icon className="h-3.5 w-3.5 shrink-0 text-white/70" aria-hidden />
      {children}
    </span>
  );
}

/**
 * Where the ratings would be, for a title that is not out. Renders nothing for
 * a released title. Ratings that do exist (festival reviews) render next to it.
 */
export function UnreleasedPill({
  className,
  ...props
}: Pick<ReleaseProps, "mediaType" | "date" | "status" | "ssrDay"> & { className?: string }) {
  const info = useReleaseInfo(props);
  if (!info.chip) return null;
  return (
    <ReleasePill kind="unreleased" title={info.phrase} className={className}>
      {info.chip}
    </ReleasePill>
  );
}

/**
 * "In theaters", for a film we can honestly say it about: JustWatch lists a
 * cinema offer in the viewer's country, or the film is recent and the caller
 * knows there is no streaming, rental or purchase option (`hasWatchOptions`
 * must be passed, true or false). The whole rule is `getReleaseInfo`. Movies only.
 */
export function InTheatersPill({
  className,
  ...props
}: Omit<ReleaseProps, "mediaType" | "hasWatchOptions"> & {
  hasWatchOptions: boolean;
  className?: string;
}) {
  const info = useReleaseInfo({ ...props, mediaType: "movie" });
  if (!info.inTheaters) return null;
  return (
    <ReleasePill kind="theaters" className={className}>
      In theaters
    </ReleasePill>
  );
}

/**
 * The date chip over card or preview art, in the slot of the community vote
 * chip (same recipe). `label` is the short date ("Dec 16"); `phrase` is the
 * full wording for assistive tech and the tooltip.
 */
export function ReleaseDateChip({
  label,
  phrase,
  className,
}: {
  label: string;
  phrase?: string | null;
  className?: string;
}) {
  return (
    <span
      data-testid="release-date-chip"
      title={phrase ?? undefined}
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-xs font-semibold tabular-nums text-white",
        className
      )}
    >
      <CalendarDays className="h-3 w-3 shrink-0" aria-hidden />
      {phrase ? <span className="sr-only">{phrase}</span> : null}
      <span aria-hidden={phrase ? true : undefined}>{label}</span>
    </span>
  );
}
