/**
 * Navigation Tool
 *
 * Returns navigation intent for client-side routing.
 * Covers every user-facing surface: detail pages, discussions, discovery,
 * search results, and the user's own pages (watchlist, diary, stats, ...).
 */

import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { FEATURES } from "@/lib/features/registry";

// Destinations that require a TMDB id
const ID_REQUIRED = new Set(["movie", "series", "person", "movie_discussions", "series_discussions"]);

// User-specific pages (only meaningful when logged in)
const USER_PAGES: Record<string, string> = {
  // Watchlist / Watched / Ratings are sections of /library (old routes redirect).
  watchlist: "/library/watchlist",
  diary: "/diary",
  stats: "/stats",
  library: "/library",
  watching: "/library/watching",
  lists: "/lists",
  ratings: "/library/ratings",
  watched: "/library/watched",
  notifications: "/notifications",
  settings: "/settings",
};

const navigationSchema = z.object({
  type: z
    .enum([
      // Detail pages (id required)
      "movie",
      "series",
      "person",
      // Per-title discussion pages (id required)
      "movie_discussions",
      "series_discussions",
      // Discovery & site pages
      "home",
      "browse",
      "topics", // topics index
      "topic", // a specific topic page (key required)
      "search", // search results page (query required)
      "discussions", // cross-site discussions hub
      "spotlight", // Spotlight index, or one page with key (universe slug or year)
      // User pages (logged-in users)
      "watchlist",
      "diary",
      "stats",
      "library",
      "watching",
      "lists",
      "ratings",
      "watched",
      "notifications",
      "settings",
      // Public member profile (username required)
      "profile",
    ])
    .describe("Destination page type"),
  id: z
    .number()
    .optional()
    .describe("TMDB id — REQUIRED for movie/series/person/*_discussions. Get it from search or smart_discover first."),
  query: z.string().optional().describe("Search text — REQUIRED for type 'search'"),
  key: z
    .string()
    .optional()
    .describe("topic: the topic slug (e.g. 'mind-bending'). spotlight: optional universe slug or year (e.g. 'dune', '2025')"),
  username: z.string().optional().describe("Member username — REQUIRED for type 'profile'"),
});

type NavigationInput = z.infer<typeof navigationSchema>;

/** Every Spotlight key the model may pass, from the one registry (so new pages appear on their own). */
const SPOTLIGHT_KEYS = FEATURES.map((f) => (f.source.type === "universe" ? f.source.slug : String(f.source.year))).join(", ");

/** A Spotlight page by universe slug ("dune", "Middle Earth") or year ("2025"); the index otherwise. */
export function spotlightPath(key: string | undefined): string {
  const want = (key ?? "").trim().toLowerCase().replace(/[\s_]+/g, "-");
  if (!want) return "/spotlight";
  const hit = FEATURES.find((f) =>
    f.source.type === "universe" ? f.source.slug === want : String(f.source.year) === want
  );
  return hit?.href ?? "/spotlight";
}

/**
 * Build the app path for a navigation intent.
 * Shared by the tool (result payload) and extractNavigation in agent.ts —
 * keep path logic in ONE place.
 */
export function buildNavigationPath(input: {
  type: string;
  id?: number;
  query?: string;
  key?: string;
  username?: string;
}): { path: string } | { error: string } {
  if (ID_REQUIRED.has(input.type) && !input.id) {
    return { error: `${input.type} navigation requires an id — use search or smart_discover to find it first` };
  }

  switch (input.type) {
    case "movie":
      return { path: `/movie/${input.id}` };
    case "series":
      return { path: `/series/${input.id}` };
    case "person":
      return { path: `/person/${input.id}` };
    case "movie_discussions":
      return { path: `/movie/${input.id}/discussions` };
    case "series_discussions":
      return { path: `/series/${input.id}/discussions` };
    case "home":
      return { path: "/" };
    case "browse":
      return { path: "/browse" };
    case "topics":
      return { path: "/topics" };
    case "topic":
      if (!input.key) return { error: "topic navigation requires a key (topic slug)" };
      return { path: `/topics/${encodeURIComponent(input.key)}` };
    case "search":
      if (!input.query?.trim()) return { error: "search navigation requires a query" };
      return { path: `/search?q=${encodeURIComponent(input.query.trim())}` };
    case "discussions":
      return { path: "/discussions" };
    case "spotlight":
      return { path: spotlightPath(input.key) };
    case "profile":
      if (!input.username?.trim()) return { error: "profile navigation requires a username" };
      return { path: `/u/${encodeURIComponent(input.username.trim())}` };
    default: {
      const userPath = USER_PAGES[input.type];
      if (userPath) return { path: userPath };
      return { path: "/" };
    }
  }
}

/** The parts of a LangChain message this reads (duck-typed: no class import needed). */
interface MessageLike {
  getType(): string;
  tool_calls?: { name: string; args: Record<string, unknown> }[];
}

/**
 * The navigation the CURRENT turn asked for: the last navigate_to call after
 * the latest user message. The thread holds every earlier turn too, so
 * scanning all of it re-offered an old "Go to page" on every later reply.
 */
export function latestNavigation(
  messages: readonly MessageLike[]
): { path: string; id?: number; type?: string } | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg.getType() === "human") return null;
    const calls = msg.tool_calls ?? [];
    for (let j = calls.length - 1; j >= 0; j--) {
      if (calls[j].name !== "navigate_to") continue;
      const args = calls[j].args as { type: string; id?: number; query?: string; key?: string; username?: string };
      const built = buildNavigationPath(args);
      if (!("error" in built)) return { path: built.path, id: args.id, type: args.type };
    }
  }
  return null;
}

/**
 * Navigate to a page in the app
 *
 * Note: This tool doesn't actually navigate - it returns a navigation intent
 * that the client will handle after receiving the response.
 */
export const navigateTool = tool(
  async (input: NavigationInput) => {
    const built = buildNavigationPath(input);

    if ("error" in built) {
      return JSON.stringify({ error: built.error });
    }

    return JSON.stringify({
      action: "navigate",
      path: built.path,
      id: input.id,
      type: input.type,
      message: `Navigating to ${built.path}`,
    });
  },
  {
    name: "navigate_to",
    description: `Send the user to a page (it opens as soon as you reply). Say where in your reply.

Use when: they ask to GO somewhere ("take me to Inception", "open my watchlist", "show the Dune spotlight"). Don't use when: they ask ABOUT something; answer in chat instead.

Destinations:
- movie / series / person, movie_discussions / series_discussions: need id (search first if you only have a name)
- home, browse, topics, topic (key), search (query: full results page), discussions (community hub)
- spotlight: the index, or one page with key = one of: ${SPOTLIGHT_KEYS}
- signed in: watchlist, watching, watched, ratings, library, diary, stats, lists, notifications, settings
- profile (username)`,
    schema: navigationSchema,
  }
);
