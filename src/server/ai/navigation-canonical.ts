/**
 * Cue's navigation, made canonical before it reaches the browser.
 *
 * `navigate_to` builds slugless paths (`/movie/1241982`). The proxy 308s those
 * to the slugged URL, and a 308 in the middle of a CLIENT navigation is fatal
 * here: Next drops `_rsc` on the redirect, our Cloudflare rule then strips the
 * `rsc` header, the follow-up returns HTML instead of a flight payload, and
 * Next falls back to a full page load. The whole app reloads, so Cue's chat
 * closes and its conversation is gone (Dec 18 2026, "when I say go somewhere it
 * closes and resets the chat"). Sending the canonical path means no redirect,
 * so `router.push` stays a soft navigation and the chat stays open.
 *
 * Fail-open: any lookup error or timeout returns the path unchanged (the old
 * behaviour), never blocks the reply for long.
 */
import { getSlug } from "@/lib/utils";
import {
  NOT_FOUND,
  canonicalMediaPath,
  parseMediaDetailPath,
  resolveMediaSlug,
  type MediaType,
} from "@/server/proxy/media-resolver";

export interface NavigationDeps {
  mediaSlug: (mediaType: MediaType, id: number) => Promise<string | null>;
  personName: (id: number) => Promise<string | null>;
}

const PERSON_RE = /^\/person\/(\d+)\/?$/;
/** Longest we wait on lookups before sending the path as it is. */
const LOOKUP_TIMEOUT_MS = 1500;

async function personNameFromDb(id: number): Promise<string | null> {
  const { prisma } = await import("@/server/db/postgres");
  const row = await prisma.person.findUnique({ where: { tmdbId: id }, select: { name: true } });
  return row?.name ?? null;
}

const defaultDeps: NavigationDeps = {
  mediaSlug: (mediaType, id) => resolveMediaSlug(mediaType, id),
  personName: personNameFromDb,
};

async function canonicalize(path: string, deps: NavigationDeps): Promise<string> {
  const person = PERSON_RE.exec(path);
  if (person) {
    const id = Number(person[1]);
    const name = await deps.personName(id);
    const slug = name ? getSlug(name) : "";
    return slug ? `/person/${id}/${slug}` : path;
  }

  const parsed = parseMediaDetailPath(path);
  if (!parsed || parsed.kind !== "media") return path;
  const slug = await deps.mediaSlug(parsed.mediaType, parsed.id);
  if (slug === null || slug === NOT_FOUND) return path;
  const base = canonicalMediaPath(parsed.mediaType, parsed.id, slug);
  if (parsed.discussions) return `${base}/discussions`;
  if (parsed.discuss) return `${base}/discuss/s${parsed.discuss.season}e${parsed.discuss.episode}`;
  return base;
}

/** The canonical form of a navigation path (unchanged when unknown or on any error). */
export async function canonicalNavigationPath(
  path: string,
  deps: NavigationDeps = defaultDeps,
  timeoutMs: number = LOOKUP_TIMEOUT_MS
): Promise<string> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<string>((resolve) => {
      timer = setTimeout(() => resolve(path), timeoutMs);
    });
    return await Promise.race([canonicalize(path, deps).catch(() => path), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** `extractNavigation`'s result with a canonical path (null stays null). */
export async function canonicalNavigation<T extends { path: string }>(
  navigation: T | null,
  deps?: NavigationDeps
): Promise<T | null> {
  if (!navigation) return null;
  return { ...navigation, path: await canonicalNavigationPath(navigation.path, deps) };
}
