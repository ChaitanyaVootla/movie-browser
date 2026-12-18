/**
 * Which tools the model may SEE for a given audience. A prompt note that
 * guests can't use a tool does not stop Kimi from calling it: it called
 * `explain_title_fit` for a guest "would I like X?" (Oct 12 2026), and
 * `get_user_profile` / `recommend_for_me` for a guest "what should I watch
 * tonight" (Dec 18 2026, each a wasted ~10k-token model call ending in an
 * error). So personal tools are not bound for guests at all. The ToolNode keeps
 * every tool, and each handler still refuses a missing userId.
 */

/** Personal tools: signed-in only, never offered to a guest. */
export const SIGNED_IN_ONLY_TOOLS: ReadonlySet<string> = new Set([
  "get_user_profile",
  "recommend_for_me",
  "get_taste_detail",
  "explain_title_fit",
  "compare_taste",
  "steer_recs",
  "record_rec_feedback",
]);

export function toolsForAudience<T extends { name: string }>(tools: readonly T[], isAuthenticated: boolean): T[] {
  return isAuthenticated ? [...tools] : tools.filter((t) => !SIGNED_IN_ONLY_TOOLS.has(t.name));
}
