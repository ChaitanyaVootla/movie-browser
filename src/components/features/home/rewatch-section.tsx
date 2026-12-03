"use client";

/**
 * Home "Watch again": films the signed-in viewer loved and has not seen in a
 * while, each with ONE reason in their own terms ("Before Dune: Part Three, out
 * Dec 15", "You gave it 4.5 stars in 2023"). DESIGN.md → Home page → Watch again.
 *
 * The home page is ISR and edge-cached, so this island renders NOTHING in the
 * server HTML or the first client render. After mount, and only for a signed-in
 * viewer whose store holds at least `REWATCH_MIN_WATCHED` watched films, it
 * calls the POST action once. It renders only when the action returned a full
 * row, so guests and thin histories never get a reserved gap or a layout jump.
 */
import { useEffect, useState } from "react";
import { History } from "lucide-react";
import { useSafeSession } from "@/hooks/use-safe-session";
import { useMounted } from "@/hooks/use-mounted";
import { useUserStore, selectCountryOverride } from "@/stores/user";
import { getRewatchPicks } from "@/server/actions/rewatch";
import { REWATCH_MIN_ITEMS, type RewatchPick } from "@/lib/rewatch/select";
import { todayString } from "@/lib/release-state";
import { getMediaHref } from "@/lib/utils";
import { MediaScroller } from "@/components/features/media/media-scroller";
import { BackdropTile, PERSONAL_TILE, ServiceLogo } from "@/components/features/home/rows/cards";

/** The vote chip's neutral recipe (over imagery). */
const CHIP = "line-clamp-1 rounded-full bg-black/70 px-2 py-0.5 text-xs font-semibold text-white";

/**
 * Where to watch it again: the service's logo (the same icon every other card
 * uses), with its name for assistive tech and as the tooltip; the name as a chip
 * only when the service has no logo.
 */
function ServiceBadge({ name, logoPath }: { name: string; logoPath: string | null }) {
  if (!logoPath) return <span className={CHIP}>On {name}</span>;
  return (
    <ServiceLogo
      name={`On ${name}`}
      logoPath={logoPath}
      className="h-8 w-8 rounded-lg shadow-sm ring-1 ring-white/20"
    />
  );
}

/** How long to wait for GeoIP before asking with the default country. */
export const REWATCH_GEO_WAIT_MS = 2500;
/** The app's fallback country when GeoIP gives nothing (as in `UserStoreProvider`). */
const DEFAULT_COUNTRY = "IN";

/** Skip the request entirely below this many watched films (no history to draw on). */
export const REWATCH_MIN_WATCHED = 3;

/** A watched film's backdrop, its title and the one reason under it; the service's logo top right. */
function RewatchCard({ pick, position }: { pick: RewatchPick; position: number }) {
  const href = getMediaHref(pick.id, true, pick.title);
  return (
    <BackdropTile
      item={{ id: pick.id, mediaType: "movie", title: pick.title, href, posterPath: null, backdropPath: pick.backdropPath }}
      heading="none"
      caption
      sub={<span data-reason={pick.reasonKind}>{pick.reason}</span>}
      badge={pick.provider ? <ServiceBadge name={pick.provider} logoPath={pick.providerLogo ?? null} /> : undefined}
      // Every card is a film the viewer has watched: no grey, no chip (the reason says it).
      marks="none"
      dim={false}
      className={PERSONAL_TILE}
      track={{ section: "watch_again", position }}
    />
  );
}

export function RewatchSection() {
  const mounted = useMounted();
  const { status } = useSafeSession();
  const hydrated = useUserStore((s) => s.isHydrated);
  const watchedCount = useUserStore((s) => s.watchedMovies.size);
  const country = useUserStore(selectCountryOverride);
  const [picks, setPicks] = useState<RewatchPick[] | null>(null);

  const eligible = mounted && status === "authenticated" && hydrated && watchedCount >= REWATCH_MIN_WATCHED;
  // The service badge needs the viewer's country, which GeoIP sets shortly after
  // load (and never on localhost, where there is no Cloudflare country header).
  // Wait for it briefly, then use the app's default country rather than none.
  const [geoWaitOver, setGeoWaitOver] = useState(false);
  useEffect(() => {
    if (!eligible || country) return;
    const timer = window.setTimeout(() => setGeoWaitOver(true), REWATCH_GEO_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [eligible, country]);
  const ready = eligible && (country !== null || geoWaitOver);

  useEffect(() => {
    if (!ready || picks !== null) return;
    let cancelled = false;
    // The viewer's own day, read after mount: never in the cached render.
    getRewatchPicks({ today: todayString(), country: country ?? DEFAULT_COUNTRY })
      .then((data) => {
        if (!cancelled) setPicks(data);
      })
      .catch(() => {
        // Fail closed: no row. A stale deploy's action id lands here too; the
        // For-you island already handles that recovery for the page.
        if (!cancelled) setPicks([]);
      });
    return () => {
      cancelled = true;
    };
    // One request per page view: a later country change does not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (!eligible || !picks || picks.length < REWATCH_MIN_ITEMS) return null;

  return (
    <section aria-label="Watch again">
      <MediaScroller
        title="Watch again"
        titleIcon={<History className="h-5 w-5 text-brand" />}
        contentPadding=""
      >
        {picks.map((pick, i) => (
          <RewatchCard key={pick.id} pick={pick} position={i} />
        ))}
      </MediaScroller>
    </section>
  );
}
