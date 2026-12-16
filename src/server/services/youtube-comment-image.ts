/**
 * Images and GIFs attached to YouTube comments (`snippet.imageUrl`, in the Data
 * API since Sep 30 2026).
 *
 * That URL is a signed link that dies six hours after we fetch it, while comments
 * are kept for 1 to 7 days, so the URL itself is never stored or sent to a
 * browser. We keep only that the comment HAS an image, and give the client
 * `/yt-comment-img/<commentId>/<sig>`: that route asks YouTube for a fresh link and
 * streams the picture, which Cloudflare then caches.
 *
 * The signature is there because every miss costs a quota unit: without it anyone
 * could walk comment ids and spend the day's YouTube quota.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

const COMMENT_ID = /^[A-Za-z0-9_.-]{10,120}$/;

function sign(commentId: string): string | null {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) return null;
  return createHmac("sha256", secret)
    .update(`yt-comment-img:${commentId}`)
    .digest("base64url")
    .slice(0, 22);
}

/** The same-origin address of a comment's image, or undefined (bad id, no secret). */
export function commentImagePath(commentId: string): string | undefined {
  if (!COMMENT_ID.test(commentId)) return undefined;
  const sig = sign(commentId);
  return sig ? `/yt-comment-img/${commentId}/${sig}` : undefined;
}

/** `[commentId, sig]` → the comment id when we signed it, else null. */
export function verifyCommentImagePath(segments: readonly string[]): string | null {
  if (segments.length !== 2) return null;
  const [commentId, sig] = segments;
  if (!COMMENT_ID.test(commentId)) return null;
  const want = sign(commentId);
  if (!want || sig.length !== want.length) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b) ? commentId : null;
}
