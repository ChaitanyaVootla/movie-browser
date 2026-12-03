"use server";

/**
 * Home "Watch again" row for the signed-in viewer (POST — never edge-cached).
 * The home page is ISR; this feeds a client island only, after mount
 * (`components/features/home/rewatch-section.tsx`). Guests and invalid input
 * get an empty list, never an error. One bounded read, no TMDB, no AI, no writes.
 */
import { z } from "zod";
import { dataLogger } from "@/lib/logger";
import { selectRewatch, sequelWindow, type RewatchPick } from "@/lib/rewatch/select";
import { fetchRewatchHistory } from "@/server/db/postgres/social/rewatch";
import { viewerId } from "@/server/services/taste/viewer";

const InputSchema = z
  .object({
    /** The viewer's own calendar day (the client reads it after mount; the server render never does). */
    today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    /** The viewer's country for "on a service" (ISO 3166-1 alpha-2), or null. */
    country: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .nullable()
      .optional(),
  })
  .strict();

export type GetRewatchPicksInput = z.input<typeof InputSchema>;

export async function getRewatchPicks(input: GetRewatchPicksInput): Promise<RewatchPick[]> {
  const parsed = InputSchema.safeParse(input);
  if (!parsed.success) return [];
  const window = sequelWindow(parsed.data.today);
  if (!window) return [];
  const uid = await viewerId();
  if (!uid) return [];
  try {
    const rows = await fetchRewatchHistory(uid, window, parsed.data.country ?? null);
    return selectRewatch(rows, parsed.data.today);
  } catch (error: unknown) {
    dataLogger.warn(
      { err: error instanceof Error ? error.message : String(error), userId: uid },
      "rewatch_picks_failed"
    );
    return [];
  }
}
