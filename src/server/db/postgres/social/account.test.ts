/**
 * Live-DB integration test: deleting an account removes the user's data,
 * keeps other people's reply threads intact, fixes like counters, erases the
 * audit trail that holds the user's data, and leaves a tombstone.
 *
 * Needs a Postgres with the schema pushed and the audit triggers applied (dev
 * DB on :5436). Self-SKIPS when the DB or the users audit trigger is missing,
 * so CI without a database stays green.
 *
 *   DATABASE_URL=postgresql://dev:dev@localhost:5436/moviebrowser \
 *     npx vitest run src/server/db/postgres/social/account.test.ts
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { CommentStatus, MediaType, Prisma } from "@prisma/client";
import { prisma } from "@/server/db/postgres";
import { auditedTransaction } from "@/server/db/audit";
import {
  clearAccountTombstone,
  deactivateAccount,
  deleteAccount,
  restoreDeactivatedAccount,
  hashGoogleId,
  isAccountTombstoned,
  setDisplayName,
} from "./account";

const VICTIM_GOOGLE = "account-delete-vitest-victim";
const OTHER_GOOGLE = "account-delete-vitest-other";
const TEST_MOVIE_ID = 999000911;

let dbReady = false;
let victimId = 0;
let otherId = 0;

async function hasUsersAuditTrigger(): Promise<boolean> {
  const rows = await prisma.$queryRaw<Array<{ tgname: string }>>(Prisma.sql`
    SELECT tgname FROM pg_trigger WHERE tgname = 'trg_audit_users'`);
  return rows.length === 1;
}

async function cleanup() {
  await prisma.comment.deleteMany({ where: { movieId: TEST_MOVIE_ID, parentId: { not: null } } });
  await prisma.comment.deleteMany({ where: { movieId: TEST_MOVIE_ID } });
  await prisma.userReview.deleteMany({ where: { movieId: TEST_MOVIE_ID } });
  await prisma.user.deleteMany({ where: { googleId: { in: [VICTIM_GOOGLE, OTHER_GOOGLE] } } });
  await prisma.deletedAccount.deleteMany({
    where: { googleIdHash: { in: [hashGoogleId(VICTIM_GOOGLE), hashGoogleId(OTHER_GOOGLE)] } },
  });
}

beforeAll(async () => {
  // Writes and deletes users: only ever against the local dev DB. The .env
  // DATABASE_URL tunnels to production.
  if (!(process.env.DATABASE_URL ?? "").includes(":5436/")) {
    console.warn("account.test: SKIPPED (DATABASE_URL is not the :5436 dev DB)");
    return;
  }
  try {
    if (!(await hasUsersAuditTrigger())) return;
    await cleanup();
    await prisma.movie.upsert({
      where: { id: TEST_MOVIE_ID },
      update: {},
      create: { id: TEST_MOVIE_ID, title: "Account Delete Test Movie" },
    });
    const victim = await prisma.user.create({
      data: { googleId: VICTIM_GOOGLE, email: `${VICTIM_GOOGLE}@example.test`, name: "Victim Fullname", username: "acctdel_victim" },
    });
    const other = await prisma.user.create({
      data: { googleId: OTHER_GOOGLE, email: `${OTHER_GOOGLE}@example.test`, name: "Other Person" },
    });
    victimId = victim.id;
    otherId = other.id;
    dbReady = true;
  } catch (error: unknown) {
    console.warn("account.test: SKIPPED, no live DB:", error instanceof Error ? error.message : error);
    dbReady = false;
  }
  if (!dbReady) console.warn("account.test: SKIPPED (no DB or no audit triggers)");
});

afterAll(async () => {
  if (dbReady) {
    await cleanup();
    await prisma.$executeRaw`DELETE FROM audit_log WHERE actor_id = ${otherId} OR (table_name = 'users' AND row_id = ${String(otherId)})`;
    await prisma.movie.deleteMany({ where: { id: TEST_MOVIE_ID } });
  }
  await prisma.$disconnect();
});

describe("account: deactivate + restore (live DB)", () => {
  it("hides everything the user made, then puts back exactly that", async () => {
    if (!dbReady) return;

    const published = await prisma.comment.create({
      data: { userId: otherId, movieId: TEST_MOVIE_ID, body: "visible", status: CommentStatus.PUBLISHED },
    });
    const pending = await prisma.comment.create({
      data: { userId: otherId, movieId: TEST_MOVIE_ID, body: "pending", status: CommentStatus.PENDING_REVIEW },
    });
    const ownDeleted = await prisma.comment.create({
      data: { userId: otherId, movieId: TEST_MOVIE_ID, body: "", status: CommentStatus.DELETED_BY_USER },
    });
    const review = await prisma.userReview.create({
      data: { userId: otherId, movieId: TEST_MOVIE_ID, mediaType: MediaType.MOVIE, body: "review", status: CommentStatus.PUBLISHED },
    });

    const ref = await auditedTransaction(otherId, (tx) => deactivateAccount(tx, otherId));
    expect(ref?.userId).toBe(otherId);
    const hidden = await prisma.user.findUnique({ where: { id: otherId } });
    expect(hidden?.deactivatedAt).not.toBeNull();
    expect(hidden?.isPublic).toBe(false);
    expect((await prisma.comment.findUnique({ where: { id: published.id } }))?.status).toBe(CommentStatus.DELETED_BY_USER);
    expect((await prisma.comment.findUnique({ where: { id: pending.id } }))?.status).toBe(CommentStatus.DELETED_BY_USER);
    expect((await prisma.userReview.findUnique({ where: { id: review.id } }))?.status).toBe(CommentStatus.DELETED_BY_USER);
    // The data itself is kept.
    expect((await prisma.comment.findUnique({ where: { id: published.id } }))?.body).toBe("visible");

    // Deactivating twice changes nothing (the snapshot is not overwritten).
    await auditedTransaction(otherId, (tx) => deactivateAccount(tx, otherId));

    await auditedTransaction(otherId, (tx) => restoreDeactivatedAccount(tx, otherId));
    const back = await prisma.user.findUnique({ where: { id: otherId } });
    expect(back?.deactivatedAt).toBeNull();
    expect(back?.isPublic).toBe(true);
    expect((await prisma.comment.findUnique({ where: { id: published.id } }))?.status).toBe(CommentStatus.PUBLISHED);
    expect((await prisma.comment.findUnique({ where: { id: pending.id } }))?.status).toBe(CommentStatus.PENDING_REVIEW);
    // A comment the user deleted themself before stays deleted.
    expect((await prisma.comment.findUnique({ where: { id: ownDeleted.id } }))?.status).toBe(CommentStatus.DELETED_BY_USER);
    expect((await prisma.userReview.findUnique({ where: { id: review.id } }))?.status).toBe(CommentStatus.PUBLISHED);

    // Restoring an active account is a no-op.
    expect(await auditedTransaction(otherId, (tx) => restoreDeactivatedAccount(tx, otherId))).toBeNull();

    await prisma.comment.deleteMany({ where: { id: { in: [published.id, pending.id, ownDeleted.id] } } });
    await prisma.userReview.deleteMany({ where: { id: review.id } });
  });
});

describe("account: display name + delete (live DB)", () => {
  it("renames, deletes everything owned, keeps reply threads, purges the trail", async () => {
    if (!dbReady) return;

    // Rename: the trigger records old/new name under the victim as actor.
    await auditedTransaction(victimId, (tx) => setDisplayName(tx, victimId, "deadbird"));
    expect((await prisma.user.findUnique({ where: { id: victimId } }))?.name).toBe("deadbird");

    // Victim content + a thread someone else replied to.
    const root = await auditedTransaction(victimId, (tx) =>
      tx.comment.create({
        data: { userId: victimId, movieId: TEST_MOVIE_ID, body: "victim secret words", status: CommentStatus.PUBLISHED },
      })
    );
    const reply = await prisma.comment.create({
      data: { userId: otherId, movieId: TEST_MOVIE_ID, parentId: root.id, body: "a reply", status: CommentStatus.PUBLISHED },
    });
    // Victim liked the other person's reply.
    await prisma.reaction.create({ data: { userId: victimId, commentId: reply.id } });
    await prisma.comment.update({ where: { id: reply.id }, data: { likeCount: 1 } });
    // The other person liked the victim's comment (cascades away with... nothing: the comment stays).
    await auditedTransaction(victimId, (tx) =>
      tx.userReview.create({
        data: { userId: victimId, movieId: TEST_MOVIE_ID, mediaType: MediaType.MOVIE, body: "victim review text" },
      })
    );
    await prisma.follow.create({ data: { followerId: otherId, followingId: victimId } });

    const deleted = await auditedTransaction(victimId, (tx) => deleteAccount(tx, victimId), { timeout: 30_000 });
    expect(deleted).toEqual({ username: "acctdel_victim", googleId: VICTIM_GOOGLE });

    // The user and everything they own are gone.
    expect(await prisma.user.findUnique({ where: { id: victimId } })).toBeNull();
    expect(await prisma.userReview.count({ where: { userId: victimId } })).toBe(0);
    expect(await prisma.follow.count({ where: { followingId: victimId } })).toBe(0);
    expect(await prisma.reaction.count({ where: { userId: victimId } })).toBe(0);

    // Their comment survives as a scrubbed node; the reply hangs off it.
    const scrubbed = await prisma.comment.findUnique({ where: { id: root.id } });
    expect(scrubbed).toMatchObject({ userId: null, body: "", status: CommentStatus.DELETED_BY_USER });
    const keptReply = await prisma.comment.findUnique({ where: { id: reply.id } });
    expect(keptReply).toMatchObject({ userId: otherId, parentId: root.id, body: "a reply", likeCount: 0 });

    // No audit row still holds their data.
    const leftovers = await prisma.$queryRaw<Array<{ n: bigint }>>(Prisma.sql`
      SELECT count(*)::bigint AS n FROM audit_log
       WHERE actor_id = ${victimId}
          OR (table_name = 'users' AND row_id = ${String(victimId)})
          OR (table_name = 'comments' AND row_id = ${String(root.id)})
          OR old_data::text LIKE '%victim%' OR new_data::text LIKE '%victim%'
          OR old_data::text LIKE '%Victim Fullname%' OR new_data::text LIKE '%Victim Fullname%'`);
    expect(Number(leftovers[0]?.n)).toBe(0);

    // Tombstoned until an explicit sign-in lifts it.
    expect(await isAccountTombstoned(VICTIM_GOOGLE)).toBe(true);
    await clearAccountTombstone(VICTIM_GOOGLE);
    expect(await isAccountTombstoned(VICTIM_GOOGLE)).toBe(false);
  });

  it("returns null for an account that no longer exists", async () => {
    if (!dbReady) return;
    expect(await auditedTransaction(victimId, (tx) => deleteAccount(tx, victimId))).toBeNull();
  });
});
