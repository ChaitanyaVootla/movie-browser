import { proxyImage } from "@/lib/tmdb-img/proxy-image";
import { verifyCommentImagePath } from "@/server/services/youtube-comment-image";
import { getCommentImageUrl } from "@/server/services/youtube";

export const runtime = "nodejs";

/** A week, not a year: the comment (and its picture) can be deleted on YouTube. */
const CACHE_WEEK = "public, max-age=86400, s-maxage=604800";

/** The image or GIF of a YouTube comment (see `youtube-comment-image.ts`). */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const commentId = verifyCommentImagePath((await params).path);
  return proxyImage(commentId ? await getCommentImageUrl(commentId) : null, CACHE_WEEK);
}
