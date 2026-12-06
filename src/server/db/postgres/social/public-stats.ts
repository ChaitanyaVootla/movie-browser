/**
 * Data for `/u/<username>/stats`: who the user is (name, avatar, accent) and
 * their PUBLIC stats snapshot. Viewer-agnostic, so the page is ISR + CDN
 * cached like the profile. Private watches never reach it (public projection,
 * see stats.ts); a private or deactivated profile returns `isPublic: false` /
 * null exactly like `getPublicProfileByUsername`.
 */
import { prisma } from "@/server/db/postgres";
import { dataLogger } from "@/lib/logger";
import { resolveAccent, resolveAvatarCrop, resolveAvatarUrl } from "@/lib/resolve-avatar";
import type { AvatarCrop } from "@/lib/avatar-crop";
import type { ProfileAccent } from "@/types/social";
import { emptyStatsSnapshot, getUserStatsSnapshot } from "./stats";
import type { StatsSnapshot } from "./stats-compute";

export interface PublicStatsPage {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  avatarCrop: AvatarCrop | null;
  accent: ProfileAccent;
  isPublic: boolean;
  /** null when the profile is private. */
  snapshot: StatsSnapshot | null;
}

export async function getPublicStatsByUsername(username: string): Promise<PublicStatsPage | null> {
  const user = await prisma.user.findFirst({
    where: { username: { equals: username, mode: "insensitive" }, deactivatedAt: null },
    select: { id: true, username: true, name: true, image: true, isPublic: true, metadata: true },
  });
  if (!user || !user.username) return null;
  const base = {
    username: user.username,
    displayName: user.name ?? user.username,
    avatarUrl: resolveAvatarUrl(user.image, user.metadata),
    avatarCrop: resolveAvatarCrop(user.metadata),
    accent: resolveAccent(user.metadata),
  };
  if (!user.isPublic) return { ...base, isPublic: false, snapshot: null };

  let snapshot: StatsSnapshot;
  try {
    snapshot = await getUserStatsSnapshot(user.id, { scope: "public" });
  } catch (error: unknown) {
    // ISR render path: never take the page down on a stats read.
    dataLogger.warn({
      action: "getPublicStatsByUsername",
      userId: user.id,
      error: error instanceof Error ? error.message : String(error),
    });
    snapshot = emptyStatsSnapshot();
  }
  return { ...base, isPublic: true, snapshot };
}
