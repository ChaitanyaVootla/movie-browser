/**
 * Account-level writes the user makes about themself: their display name, and
 * deleting the account.
 *
 * "Delete my account" in Settings DEACTIVATES (deactivateAccount): the data
 * stays, everything the user made disappears from the site, and signing in
 * again with the same Google account restores it (reactivateAccount, called
 * from auth.ts). Admins see deactivated accounts in the Users tab.
 *
 * deleteAccount is the real erase, for a request to remove the data itself
 * (not wired to any UI). Every user-owned table FKs `users` with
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
import { z } from "zod";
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

// ---------------------------------------------------------------------------
// Deactivation (what "Delete my account" does)
// ---------------------------------------------------------------------------

/** Statuses another person could see, or that moderation could publish later. */
const HIDEABLE_STATUSES = [CommentStatus.PUBLISHED, CommentStatus.PENDING_REVIEW, CommentStatus.FLAGGED];

const HiddenRowSchema = z.object({ id: z.number().int(), status: z.nativeEnum(CommentStatus) });

/** Stored in users.deactivation: exactly what deactivation changed. */
const DeactivationSnapshotSchema = z.object({
  isPublic: z.boolean(),
  comments: z.array(HiddenRowSchema),
  reviews: z.array(HiddenRowSchema),
  listIds: z.array(z.number().int()),
});
export type DeactivationSnapshot = z.infer<typeof DeactivationSnapshotSchema>;

export interface AccountRef {
  userId: number;
  username: string | null;
  googleId: string;
}

/**
 * Hide the account and everything it made, keeping the data. Comments and
 * reviews become DELETED_BY_USER (comments render "Deleted by author" in
 * threads, reviews drop out of every public read), public lists go private,
 * the profile 404s, and the user leaves follower lists, notifications, mention
 * search and taste matching. Idempotent. Run inside auditedTransaction(userId).
 */
export async function deactivateAccount(tx: AuditTx, userId: number): Promise<AccountRef | null> {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { username: true, googleId: true, isPublic: true, deactivatedAt: true },
  });
  if (!user) return null;
  const ref = { userId, username: user.username, googleId: user.googleId };
  if (user.deactivatedAt) return ref;

  const [comments, reviews, lists] = await Promise.all([
    tx.comment.findMany({
      where: { userId, status: { in: HIDEABLE_STATUSES } },
      select: { id: true, status: true },
    }),
    tx.userReview.findMany({
      where: { userId, status: { in: HIDEABLE_STATUSES } },
      select: { id: true, status: true },
    }),
    tx.list.findMany({ where: { ownerId: userId, isPublic: true }, select: { id: true } }),
  ]);

  if (comments.length > 0) {
    await tx.comment.updateMany({
      where: { id: { in: comments.map((c) => c.id) } },
      data: { status: CommentStatus.DELETED_BY_USER },
    });
  }
  if (reviews.length > 0) {
    await tx.userReview.updateMany({
      where: { id: { in: reviews.map((r) => r.id) } },
      data: { status: CommentStatus.DELETED_BY_USER },
    });
  }
  if (lists.length > 0) {
    await tx.list.updateMany({ where: { id: { in: lists.map((l) => l.id) } }, data: { isPublic: false } });
  }

  const snapshot: DeactivationSnapshot = {
    isPublic: user.isPublic,
    comments,
    reviews,
    listIds: lists.map((l) => l.id),
  };
  await tx.user.update({
    where: { id: userId },
    data: { deactivatedAt: new Date(), isPublic: false, deactivation: snapshot },
  });
  return ref;
}

/** Restore what deactivateAccount hid. No-op for an active account. */
export async function restoreDeactivatedAccount(tx: AuditTx, userId: number): Promise<AccountRef | null> {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { username: true, googleId: true, deactivatedAt: true, deactivation: true },
  });
  if (!user?.deactivatedAt) return null;

  const parsed = DeactivationSnapshotSchema.safeParse(user.deactivation);
  // A missing or unreadable snapshot still reactivates the account; only the
  // hidden content stays hidden (and the profile goes public, the default).
  const snapshot: DeactivationSnapshot = parsed.success
    ? parsed.data
    : { isPublic: true, comments: [], reviews: [], listIds: [] };

  // Put each row back to the status it had, unless something else changed it
  // since (only rows deactivation left as DELETED_BY_USER are touched).
  for (const status of HIDEABLE_STATUSES) {
    const commentIds = snapshot.comments.filter((c) => c.status === status).map((c) => c.id);
    if (commentIds.length > 0) {
      await tx.comment.updateMany({
        where: { id: { in: commentIds }, userId, status: CommentStatus.DELETED_BY_USER },
        data: { status },
      });
    }
    const reviewIds = snapshot.reviews.filter((r) => r.status === status).map((r) => r.id);
    if (reviewIds.length > 0) {
      await tx.userReview.updateMany({
        where: { id: { in: reviewIds }, userId, status: CommentStatus.DELETED_BY_USER },
        data: { status },
      });
    }
  }
  if (snapshot.listIds.length > 0) {
    await tx.list.updateMany({
      where: { id: { in: snapshot.listIds }, ownerId: userId },
      data: { isPublic: true },
    });
  }
  await tx.user.update({
    where: { id: userId },
    data: { deactivatedAt: null, deactivation: Prisma.DbNull, isPublic: snapshot.isPublic },
  });
  return { userId, username: user.username, googleId: user.googleId };
}
