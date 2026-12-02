/*
 * The AI one-liner ("hook") of a title, as the Spotlight pages carry it: a
 * plain record keyed by media type and TMDB id. Pure data and helpers, safe in
 * client components; the database read is src/server/services/title-hooks.ts.
 */

export interface TitleRef {
  id: number;
  mediaType: "movie" | "series";
}

/** Hooks by `hookKey`. A title with no hook has no entry. */
export type TitleHooks = Readonly<Record<string, string>>;

export const NO_HOOKS: TitleHooks = Object.freeze({});

/** Longest hook a page will print. A longer one is a paragraph, not a one-liner. */
export const HOOK_MAX_CHARS = 220;

export function hookKey(title: TitleRef): string {
  return `${title.mediaType}:${title.id}`;
}

/** The hook for a title, or null. */
export function hookFor(hooks: TitleHooks, title: TitleRef | null | undefined): string | null {
  if (!title) return null;
  return hooks[hookKey(title)] ?? null;
}

/** A stored hook as a page prints it, or null when it is empty or too long. */
export function cleanHook(raw: string | null | undefined): string | null {
  const hook = raw?.replace(/\s+/g, " ").trim() ?? "";
  if (hook.length === 0 || hook.length > HOOK_MAX_CHARS) return null;
  return hook;
}

/** The distinct titles of a list, in order, without the gaps. */
export function uniqueRefs(titles: readonly (TitleRef | null | undefined)[]): TitleRef[] {
  const seen = new Set<string>();
  const refs: TitleRef[] = [];
  for (const title of titles) {
    if (!title) continue;
    const key = hookKey(title);
    if (seen.has(key)) continue;
    seen.add(key);
    refs.push({ id: title.id, mediaType: title.mediaType });
  }
  return refs;
}
