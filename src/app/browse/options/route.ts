/**
 * GET /browse/options?region=XX&type=movie|tv — the services, studios and
 * networks the /browse filters offer as logos. Outside /api/ and with
 * `s-maxage` so Cloudflare caches it (see /browse/results). Only the canonical
 * query is answered, so the edge key space is regions × 2.
 */
import { NextRequest, NextResponse } from "next/server";
import { getBrowseOptions } from "@/server/services/browse-options";

export const runtime = "nodejs";

const OK_CACHE = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";
const EMPTY_CACHE = "public, max-age=0, s-maxage=300";
const BAD_CACHE = "public, max-age=300, s-maxage=86400";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const q = request.nextUrl.searchParams;
  const region = q.get("region") ?? "";
  const type = q.get("type") ?? "";
  const canonical = `region=${region}&type=${type}`;
  if (
    !/^[A-Z]{2}$/.test(region) ||
    (type !== "movie" && type !== "tv") ||
    request.nextUrl.search.slice(1) !== canonical
  ) {
    return NextResponse.json(
      { error: "expected ?region=XX&type=movie|tv" },
      { status: 400, headers: { "Cache-Control": BAD_CACHE } }
    );
  }
  const options = await getBrowseOptions(type, region);
  return NextResponse.json(options, {
    headers: { "Cache-Control": options.providers.length > 0 ? OK_CACHE : EMPTY_CACHE },
  });
}
