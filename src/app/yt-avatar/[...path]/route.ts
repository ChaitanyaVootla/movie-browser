import { YT_AVATAR_HOST, parseYoutubeAvatarPath } from "@/lib/tmdb-img/path";
import { proxyImage } from "@/lib/tmdb-img/proxy-image";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const p = parseYoutubeAvatarPath((await params).path);
  return proxyImage(p ? new URL(p, YT_AVATAR_HOST).href : null);
}
