/**
 * GET /browse/extras?ids=1,2,3&region=XX&type=movie|tv — what the detailed
 * /browse list adds to a page of discover results (one-liner, runtime or
 * seasons, IMDb / Rotten Tomatoes, services in the region). Read-only Postgres
 * (`getBrowseExtras`), outside /api/ and with `s-maxage` so Cloudflare caches
 * it, like /browse/results and /browse/options.
 *
 * Only the canonical query is answered (ids sorted, unique, at most 40; keys in
 * this order), so the edge key space stays bounded; anything else is a
 * cacheable 400.
 */
import { NextRequest, NextResponse } from "next/server";
import { getBrowseExtras, MAX_EXTRAS_IDS } from "@/server/services/browse-extras";
import { browseExtrasQuery } from "@/lib/browse/extras-query";

export const runtime = "nodejs";

const OK_CACHE = "public, max-age=600, s-maxage=21600, stale-while-revalidate=86400";
const EMPTY_CACHE = "public, max-age=0, s-maxage=300";
const BAD_CACHE = "public, max-age=300, s-maxage=86400";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const q = request.nextUrl.searchParams;
  const type = q.get("type");
  const region = q.get("region") ?? "";
  const ids = (q.get("ids") ?? "").split(",").map(Number);
  const valid =
    (type === "movie" || type === "tv") &&
    /^[A-Z]{2}$/.test(region) &&
    ids.length > 0 &&
    ids.length <= MAX_EXTRAS_IDS &&
    ids.every((id) => Number.isInteger(id) && id > 0) &&
    request.nextUrl.search.slice(1) === browseExtrasQuery(type, region, ids);
  if (!valid) {
    return NextResponse.json(
      { error: "expected ?ids=<sorted unique ids>&region=XX&type=movie|tv" },
      { status: 400, headers: { "Cache-Control": BAD_CACHE } }
    );
  }
  const extras = await getBrowseExtras(type, region, ids);
  return NextResponse.json(extras, {
    headers: { "Cache-Control": Object.keys(extras).length > 0 ? OK_CACHE : EMPTY_CACHE },
  });
}
