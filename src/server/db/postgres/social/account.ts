/**
 * Account-level writes the user makes about themself: their display name, and
 * deleting the whole account.
 *
 * Deletion is a hard delete. Every user-owned table FKs `users` with
 * `onDelete: Cascade` (watch history, ratings, reviews, lists, follows,
 * notifications, imports, push subscriptions, sessions, ...). The exceptions
 * are SetNull on purpose and are handled here:
 *   - comments keep their place in other people's reply threads, so their
 *     body and attachment are scrubbed first (same shape as a user deleting
 *     one comment: status DELETED_BY_USER, body ""), and they render as
 *     "former member";
 *   - list items the user added to someone else's list and notifications they
 *     caused just lose the actor.
 * The audit trail for the account is erased too (see purgeAuditTrail), and a
 * tombstone stops a still-live JWT on another device from re-creating the row.
 */
import { createHash } from "node:crypto";
import { Prisma, CommentStatus, ReactionType } from "@prisma/client";
import { prisma } from "@/server/db/postgres";
import type { AuditTx } from "@/server/db/audit";

/** Big accounts (thousands of watch events) cascade a lot of rows. */
export const DELETE_ACCOUNT_TIMEOUT_MS = 60_000;

export function hashGoogleId(googleId: string): string {
  return createHash("sha256").update(`google:${googleId}`).digest("hex");
}

export async function setDisplayName(tx: AuditTx, userId: number, name: string) {
  return tx.user.update({
    where: { id: userId },
    data: { name },
    select: { username: true },
  });
}

export interface DeletedAccountInfo {
  username: string | null;
  googleId: string;
}

/**
 * Delete the account and everything it owns. Must run inside an
 * auditedTransaction for `userId` (so the trigger rows it writes carry this
 * actor and are then purged with the rest of the trail).
 */
export async function deleteAccount(tx: AuditTx, userId: number): Promise<DeletedAccountInfo | null> {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { username: true, googleId: true },
  });
  if (!user) return null;

  // Likes this user gave: the denormalized counters on other people's
  // comments and reviews would otherwise keep counting them after the
  // reactions cascade away.
  const likes = await tx.reaction.findMany({
    where: { userId, type: ReactionType.LIKE },
    select: { commentId: true, reviewId: true },
  });
  const likedComments = likes.flatMap((r) => (r.commentId === null ? [] : [r.commentId]));
  const likedReviews = likes.flatMap((r) => (r.reviewId === null ? [] : [r.reviewId]));
  if (likedComments.length > 0) {
    await tx.comment.updateMany({
      where: { id: { in: likedComments }, likeCount: { gt: 0 } },
      data: { likeCount: { decrement: 1 } },
    });
  }
  if (likedReviews.length > 0) {
    await tx.userReview.updateMany({
      where: { id: { in: likedReviews }, likeCount: { gt: 0 }, userId: { not: userId } },
      data: { likeCount: { decrement: 1 } },
    });
  }

  // Comments: scrub, keep the row (replies hang off it). userId goes NULL via
  // the SetNull FK when the user row is deleted below.
  const comments = await tx.comment.findMany({ where: { userId }, select: { id: true } });
  const commentIds = comments.map((c) => c.id);
  if (commentIds.length > 0) {
    await tx.commentEntityMention.deleteMany({ where: { commentId: { in: commentIds } } });
    await tx.comment.updateMany({
      where: { id: { in: commentIds } },
      data: {
        status: CommentStatus.DELETED_BY_USER,
        body: "",
        aiLabels: Prisma.DbNull,
        attachmentEntityType: null,
        attachmentMovieId: null,
        attachmentSeriesId: null,
        attachmentPersonId: null,
        attachmentImagePath: null,
      },
    });
  }

  const reviews = await tx.userReview.findMany({ where: { userId }, select: { id: true } });
  const reviewIds = reviews.map((r) => r.id);

  await tx.user.delete({ where: { id: userId } });

  await purgeAuditTrail(tx, userId, commentIds, reviewIds);

  await tx.deletedAccount.upsert({
    where: { googleIdHash: hashGoogleId(user.googleId) },
    create: { googleIdHash: hashGoogleId(user.googleId) },
    update: { deletedAt: new Date() },
  });

  return { username: user.username, googleId: user.googleId };
}

/**
 * Erase the audit rows that hold this person's data: everything they did
 * (actor), the history of their users row (old/new name, email), and the
 * history of their comments and reviews (bodies), whoever made the change.
 * Runs after the delete, in the same transaction, so the rows the triggers
 * just wrote for the cascade go too.
 */
async function purgeAuditTrail(tx: AuditTx, userId: number, commentIds: number[], reviewIds: number[]) {
  await tx.auditLog.deleteMany({
    where: {
      OR: [
        { actorId: userId },
        { tableName: "users", rowId: String(userId) },
        ...(commentIds.length > 0
          ? [{ tableName: "comments", rowId: { in: commentIds.map(String) } }]
          : []),
        ...(reviewIds.length > 0
          ? [{ tableName: "user_reviews", rowId: { in: reviewIds.map(String) } }]
          : []),
      ],
    },
  });
}

/** True when this Google account deleted itself and has not signed in since. */
export async function isAccountTombstoned(googleId: string): Promise<boolean> {
  const row = await prisma.deletedAccount.findUnique({
    where: { googleIdHash: hashGoogleId(googleId) },
    select: { googleIdHash: true },
  });
  return row !== null;
}

/** An explicit sign-in is a new sign-up: lift the tombstone. */
export async function clearAccountTombstone(googleId: string): Promise<void> {
  await prisma.deletedAccount.deleteMany({ where: { googleIdHash: hashGoogleId(googleId) } });
}
