/*
 * Tonight's pick: which films, the same for everyone (server, `home-rows.ts`).
 * Which of them a given viewer sees is `usePickOrder` in `daily-pick.tsx`.
 */

import { PICK_CANDIDATES } from "./limits";

export { PICK_CANDIDATES };

/**
 * The pick and its alternates for a day, the same for everyone: from the
 * well-liked films (7 or more) when there are at least three, otherwise from
 * all of them, starting at the day of the year and wrapping. Filled up from the
 * rest of the list when the pool is short.
 */
export function pickCandidates<T extends { id: number; rating: number }>(
  films: readonly T[],
  dayOfYear: number,
  count: number = PICK_CANDIDATES
): T[] {
  const liked = films.filter((f) => f.rating >= 7);
  const pool = liked.length >= 3 ? liked : films;
  if (pool.length === 0) return [];
  const start = ((dayOfYear % pool.length) + pool.length) % pool.length;
  const out: T[] = [];
  for (let i = 0; i < pool.length && out.length < count; i++) out.push(pool[(start + i) % pool.length]);
  for (const f of films) {
    if (out.length >= count) break;
    if (!out.some((o) => o.id === f.id)) out.push(f);
  }
  return out;
}
