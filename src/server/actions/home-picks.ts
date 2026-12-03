"use server";

/**
 * More of the home page's OUR PICKS (tonight's pick, Streaming now) for a
 * signed-in viewer who has already seen most of the ones the cached page
 * carries. POST, never edge-cached; called at most once per page view, after
 * hydration, by `components/features/home/rows/picks-top-up.ts`.
 *
 * The client sends what to leave out (the viewer's watched and disliked films,
 * and what the page already shows): the server needs no per-viewer read. Guests
 * and invalid input get `[]`. Bounded by `getPickTopUp` (3 cached TMDB list
 * calls, at most count + 4 cached detail calls, two read-only database reads).
 */
import { z } from "zod";
import { auth } from "@/lib/auth";
import { dataLogger } from "@/lib/logger";
import { getPickTopUp } from "@/server/services/home-rows";
import type { HomeFeature } from "@/components/features/home/rows/types";
import { TOP_UP_COUNT } from "@/components/features/home/rows/limits";

/** The most a top-up returns: four for the pick card, ten for the row. */
const MAX_COUNT = TOP_UP_COUNT;

const InputSchema = z
  .object({
    exclude: z.array(z.number().int().positive()).max(5000),
    count: z.number().int().min(1).max(MAX_COUNT),
  })
  .strict();

export type GetPickTopUpInput = z.input<typeof InputSchema>;

/**
 * `ok: false` is a FAILURE (the client retries, and never treats it as "nothing
 * left"); `ok: true` with `items: []` means nothing unseen is left (or a guest).
 */
export async function getHomePickTopUp(input: GetPickTopUpInput): Promise<{ ok: boolean; items: HomeFeature[] }> {
  const parsed = InputSchema.safeParse(input);
  if (!parsed.success) return { ok: true, items: [] };
  try {
    const session = await auth();
    if (!session?.user) return { ok: true, items: [] };
    const items = await getPickTopUp(new Set(parsed.data.exclude), parsed.data.count);
    if (items === null) {
      dataLogger.warn({ exclude: parsed.data.exclude.length }, "home_pick_top_up_pool_unavailable");
      return { ok: false, items: [] };
    }
    return { ok: true, items };
  } catch (error: unknown) {
    dataLogger.warn({ err: error instanceof Error ? error.message : String(error) }, "home_pick_top_up_failed");
    return { ok: false, items: [] };
  }
}
