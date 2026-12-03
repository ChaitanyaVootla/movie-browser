"use client";

import { useMemo } from "react";
import Link from "next/link";
import { CARD_ONE_LINER } from "@/lib/design";
import { cn } from "@/lib/utils";
import type { HomeFeature } from "./types";
import { Actions, Availability, CastLine, Ratings, STRETCHED, metaLine } from "./rich-cards";
import { BackdropTile, PosterTile, TitleImage, TitleLogo } from "./cards";
import { ViewerMarks } from "@/components/features/media/viewer-marks";
import { PICK_CANDIDATES } from "./pick";
import { PICK_RESERVE, usePicksTopUp } from "./picks-top-up";
import { useViewerDecision } from "./use-viewer-row";
import { useViewerHistory } from "@/components/features/media/viewer-state";

/*
 * Tonight's pick (DESIGN.md -> Home page). One film a day, the same in the
 * cached HTML for everyone; after the user store has hydrated, a signed-in
 * viewer only ever sees films they have neither watched nor disliked
 * (`usePickOrder`). Every row of the copy has a fixed height, so a swap never
 * moves anything.
 *
 * Layout:
 * - phone and tablet: the backdrop on top (16:9), the copy under it;
 * - from 1024px: one 380px-tall row. The backdrop on the left at 16:9 from
 *   1280px (676px wide, under the 800px a 1280px backdrop stays sharp at; a
 *   little narrower than 16:9 just above 1024px), the copy beside it;
 * - from 1400px the room left over holds more films ("Also tonight"): two
 *   backdrop tiles stacked (named by their logo over a scrim), and from 1920px
 *   posters the card's full height (three; four from 2150px; no title
 *   printed: a poster carries its own), the copy column taking what is left.
 */

/**
 * Which path the pick card took, on `data-pick-state` (and `usePickRow`'s
 * `data-pick-state` on Streaming now), so a browser check can tell:
 * - `default`: no viewer state (a guest, the server HTML, before hydration);
 * - `filtered`: the day's films minus what the viewer has seen were enough;
 * - `pending`: short, the top-up is in flight;
 * - `topped-up`: short, the top-up answered and filled it;
 * - `exhausted`: the top-up answered and nothing unseen is left (the card goes);
 * - `failed`: the top-up failed or timed out twice: the card keeps what it has
 *   (and goes only if that is nothing); the next mount retries.
 */
export type PickState = "default" | "filtered" | "pending" | "topped-up" | "exhausted" | "failed";

export interface PickOrder {
  state: PickState;
  /** Null: nothing to show (the card renders only its empty, attribute-carrying wrapper). */
  pick: HomeFeature | null;
  others: HomeFeature[];
  /** Hold the card invisible in its own box (no jump) while the top-up runs. */
  hold: boolean;
}

/**
 * Which film this viewer sees as the pick, and which beside it. A pick the
 * viewer has seen or disliked is never shown. A FINAL answer (enough unseen
 * films, or the top-up's answer) is decided once and kept, so marking the pick
 * watched from its own action row does not swap it away. A transient failure is
 * not final: it never deletes the card when there is an unseen film to show, and
 * a later mount tries again.
 */
export function usePickOrder(candidates: readonly HomeFeature[]): PickOrder {
  const history = useViewerHistory();
  const fresh = useMemo(
    () =>
      history ? candidates.filter((c) => !history.watched(c.id, "movie") && !history.disliked(c.id, "movie")) : null,
    [history, candidates]
  );
  const ids = useMemo(() => candidates.map((c) => c.id), [candidates]);
  const short = fresh !== null && fresh.length < PICK_CANDIDATES;
  const topUp = usePicksTopUp(history, short, ids);
  const { value } = useViewerDecision<{ list: HomeFeature[]; state: PickState }>((h) => {
    const unseen = candidates.filter((c) => !h.watched(c.id, "movie") && !h.disliked(c.id, "movie"));
    if (unseen.length >= PICK_CANDIDATES) return { list: unseen, state: "filtered" };
    if (topUp.status !== "done") return null;
    const have = new Set(unseen.map((c) => c.id));
    const extra = topUp.items
      .slice(0, PICK_RESERVE)
      .filter((c) => !have.has(c.id) && !h.watched(c.id, "movie") && !h.disliked(c.id, "movie"));
    const list = [...unseen, ...extra].slice(0, PICK_CANDIDATES);
    return { list, state: list.length > 0 ? "topped-up" : "exhausted" };
  }, history);

  if (value) {
    const [pick = null, ...others] = value.list;
    return { state: pick ? value.state : "exhausted", pick, others, hold: false };
  }
  if (!fresh) return { state: "default", pick: candidates[0] ?? null, others: candidates.slice(1), hold: false };
  if (topUp.status === "failed") {
    // Not final: show what is unseen; nothing only when nothing is.
    const [pick = null, ...others] = fresh;
    return { state: "failed", pick, others, hold: false };
  }
  // In flight. The day's pick unseen: show it now (only "Also tonight" may still fill).
  // Seen: hold the card invisible in its own box until the answer.
  const dayPickUnseen = fresh[0]?.id === candidates[0]?.id;
  return dayPickUnseen
    ? { state: "pending", pick: fresh[0], others: fresh.slice(1), hold: false }
    : { state: "pending", pick: candidates[0] ?? null, others: candidates.slice(1), hold: true };
}

export function DailyPick({
  item,
  alternates = [],
  ssrDay,
  pad = "",
}: {
  item: HomeFeature;
  alternates?: HomeFeature[];
  ssrDay: string;
  pad?: string;
}) {
  const candidates = useMemo(() => [item, ...alternates], [item, alternates]);
  const { state, pick, others, hold } = usePickOrder(candidates);
  if (!pick) return <section className={pad} data-pick-state={state} hidden />;

  return (
    <section className={pad} data-pick-state={state} aria-busy={hold || undefined}>
      <article
        data-pick-id={pick.id}
        className={cn(
          "group relative flex flex-col overflow-hidden rounded-xl border bg-card lg:h-[380px] lg:flex-row",
          hold && "invisible"
        )}
      >
        <div className="relative block aspect-video flex-shrink-0 overflow-hidden bg-muted lg:aspect-auto lg:h-full lg:w-[58%] xl:w-[676px]">
          <TitleImage key={pick.id} item={pick} kind="backdrop-lg" />
          <ViewerMarks id={pick.id} mediaType="movie" mark="chip" />
          <span className="absolute inset-0 bg-gradient-to-t from-card to-transparent to-40% lg:bg-gradient-to-l lg:to-30%" />
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2.5 p-5 md:p-8 lg:py-5 lg:pl-4 lg:pr-8 min-[1400px]:w-[21rem] min-[1400px]:flex-none min-[1536px]:w-[26rem] min-[1920px]:w-auto min-[1920px]:flex-1">
          <p className="text-sm font-semibold text-muted-foreground">Tonight&rsquo;s pick</p>
          <h3 className="flex h-16 items-center md:h-20 lg:h-16">
            <Link href={pick.href} prefetch={false} className={STRETCHED}>
              <TitleLogo
                title={pick.title}
                logoPath={pick.logoPath}
                size="w500"
                className="max-h-16 max-w-[70%] md:max-h-20 lg:max-h-16 lg:max-w-[85%]"
                textClassName="line-clamp-2 text-2xl font-bold tracking-tight text-foreground"
              />
            </Link>
          </h3>
          <p className={cn(CARD_ONE_LINER, "min-h-[2lh] max-w-md")}>{pick.oneLiner}</p>
          <div className="flex h-7 items-center overflow-hidden">
            <Ratings item={pick} />
          </div>
          <div className="flex h-6 items-center gap-3">
            <p className="min-w-0 truncate text-xs font-medium text-muted-foreground">{metaLine(pick)}</p>
            <Availability item={pick} ssrDay={ssrDay} />
          </div>
          <div className="h-8">
            <CastLine item={pick} />
          </div>
          <Actions key={pick.id} item={pick} />
        </div>

        {others.length > 0 && (
          // `relative z-10`: above the pick's card-wide link, so a click between tiles opens nothing.
          <div className="relative z-10 hidden min-w-0 flex-1 flex-col gap-2 border-l border-border bg-card px-6 py-4 min-[1400px]:flex min-[1920px]:flex-none">
            <p className="text-sm font-semibold text-muted-foreground">Also tonight</p>
            <ul className="flex min-h-0 flex-1 flex-col gap-3 min-[1920px]:flex-row">
              {others.map((o, i) => (
                <li key={o.id} className={cn(
                    "min-[1920px]:w-[212px]",
                    i >= 2 && "hidden min-[1920px]:block",
                    i >= 3 && "min-[1920px]:hidden min-[2150px]:block"
                  )}>
                  {/* 1400-1919px: backdrops, named by their logo over a scrim. From
                      1920px: posters, which carry their own title (none printed). */}
                  <BackdropTile
                    item={o}
                    className="min-[1920px]:hidden"
                    artClassName="rounded-lg"
                    track={{ section: "also_tonight", position: i }}
                  />
                  <PosterTile
                    item={o}
                    className="hidden min-[1920px]:block"
                    track={{ section: "also_tonight", position: i }}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>
    </section>
  );
}
