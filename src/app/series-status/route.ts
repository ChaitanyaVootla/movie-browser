/**
 * GET /series-status?ids=<ascending unique ids>: which of these series were
 * cancelled, and after how many seasons. `{ "1399": 2 }`; ids not cancelled (or
 * not in our database) are simply absent.
 *
 * Feeds the "Cancelled" chip on cards, whose list data carries no status. Read
 * from Postgres only (one primary-key lookup), never TMDB. Lives OUTSIDE /api/
 * so the Cloudflare anon cache rule caches it (that rule excludes /api/*), and
 * answers only the canonical query (`src/lib/series-status.ts`).
 */
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/server/db/postgres";
import { dataLogger } from "@/lib/logger";
import { CANCELED_STATUS, parseStatusQuery, type CancelledMap } from "@/lib/series-status";

export const runtime = "nodejs";

const log = dataLogger.child({ service: "series-status" });

/** A status changes rarely (a revival, a late cancellation): a day at the edge. */
const OK_CACHE = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";
const BAD_CACHE = "public, max-age=300, s-maxage=3600";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const parsed = parseStatusQuery(request.nextUrl.search);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: "non-canonical query" },
      { status: 400, headers: { "Cache-Control": BAD_CACHE } }
    );
  }
  try {
    const rows = await prisma.series.findMany({
      where: { id: { in: parsed.ids }, status: CANCELED_STATUS },
      select: { id: true, numberOfSeasons: true },
    });
    const body: CancelledMap = {};
    for (const row of rows) body[String(row.id)] = row.numberOfSeasons ?? null;
    return NextResponse.json(body, { headers: { "Cache-Control": OK_CACHE } });
  } catch (error: unknown) {
    // Fail open: no chips is the old behaviour, and an error must not be cached.
    log.warn({ event: "series_status_failed", error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json({}, { headers: { "Cache-Control": "no-store" } });
  }
}
