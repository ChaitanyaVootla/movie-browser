/**
 * One-line description of the page the user is on.
 *
 * Used twice: the system prompt carries it on every turn (so "this movie" needs
 * no get_page_context round trip — that call cost a whole extra LLM call,
 * ~10k input tokens, on every "is this good?"), and get_page_context returns it
 * as its `hint`. Pure: no user data, no I/O.
 */

import { describeLibraryView } from "@/lib/ai-page-query";
import type { PageContext } from "./state";

const MAX_TITLE = 120;

function clean(text: string): string {
  return text.replace(/[\r\n]+/g, " ").slice(0, MAX_TITLE);
}

export function describePage(page: PageContext | null | undefined): string | null {
  if (!page?.path) return null;
  const parts = page.path.split("/").filter(Boolean);
  const section = parts[0] ?? "";

  if (page.mediaType && page.itemId) {
    const label = page.itemTitle ? `"${clean(page.itemTitle)}"` : `a ${page.mediaType}`;
    const facts = [`${page.mediaType} id ${page.itemId}`];
    if (page.year) facts.push(String(page.year).slice(0, 4));
    if (page.genres?.length) facts.push(page.genres.slice(0, 4).join(", "));
    if (page.rating) facts.push(`rated ${page.rating}/10`);
    if (page.status && page.mediaType === "series") facts.push(page.status);
    const sub = parts.includes("discussions") || parts.includes("discuss") ? " (its discussion board)" : "";
    return `Viewing ${label}${sub} — ${facts.join(" · ")}. "This"/"it" means this ${page.mediaType}.`;
  }

  switch (section) {
    case "":
      return page.query?.tune
        ? `Home page; their For-you row is tuned to "${clean(page.query.tune)}".`
        : "Home page (trending, their picks, Spotlight).";
    case "browse":
      return "Browse page (filters). Ask what they're after, or use smart_discover.";
    case "library":
    case "watchlist":
    case "watched":
    case "ratings":
      return `Their library, viewing the ${describeLibraryView(page.path, page.query)}. smart_discover({ fromWatchlist: true }) lists saved titles; get_user_profile has their history.`;
    case "diary":
      return "Their watch diary — a good moment for what-next picks.";
    case "stats":
      return "Their watch stats — get_user_profile has the numbers.";
    case "lists":
      return "Their lists.";
    case "discussions":
      return "The community discussions hub.";
    case "u":
      return parts[1] ? `Member profile of ${clean(parts[1])}.` : "A member profile.";
    case "topics":
      return parts[1]
        ? `The "${clean(parts[1])}" topic page. For more of this vibe, smart_discover with a matching semanticQuery.`
        : "The topics index (mood collections).";
    case "search":
      return page.query?.q ? `Search results for "${clean(page.query.q)}".` : "The search page.";
    case "spotlight":
      return "The Spotlight index (universe and year-in-review pages).";
    case "universe":
      return parts[1] ? `Spotlight page about the ${clean(parts[1])} universe.` : "A Spotlight universe page.";
    case "year":
      return parts[1] ? `Spotlight: ${clean(parts[1])} in film and TV${parts[2] ? ` (${clean(parts[2])})` : ""}.` : "A Spotlight year page.";
    case "country":
    case "language":
      return parts[1] ? `Spotlight: films from ${section} "${clean(parts[1])}"${parts[2] ? ` in ${clean(parts[2])}` : ""}.` : `A Spotlight ${section} page.`;
    default:
      return `On ${clean(page.path)}.`;
  }
}
