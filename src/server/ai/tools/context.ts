/**
 * Page Context Tool
 *
 * The page itself is already in the system prompt (`describePage`), so this
 * tool exists for what the prompt can't carry: the signed-in user's status on
 * the current title (watched / on watchlist / rating) and the page's
 * whitelisted view state (`query`).
 */

import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { RunnableConfig } from "@langchain/core/runnables";
import { getUserItemStatus } from "@/server/db/user-data";
import { getUserIdFromConfig } from "../utils";
import type { PageContext } from "../state";
import { describePage } from "../page-context";

export type { PageContext };

const pageContextSchema = z.object({}).describe("No parameters: the current page is injected automatically.");

export const getPageContextTool = tool(
  async (_input: z.infer<typeof pageContextSchema>, config?: RunnableConfig) => {
    const pageContext = config?.configurable?.pageContext as PageContext | undefined;

    if (!pageContext || !pageContext.path) {
      return JSON.stringify({
        page: "unknown",
        hint: "Page not known. Ask what they're looking at, or use search.",
      });
    }

    const pathParts = pageContext.path.split("/").filter(Boolean);
    const response: Record<string, unknown> = {
      page: pathParts[0] || "home",
      path: pageContext.path,
    };
    if (pageContext.query) response.query = pageContext.query;

    if (pageContext.mediaType && pageContext.itemId) {
      const item: Record<string, unknown> = {
        type: pageContext.mediaType,
        id: pageContext.itemId,
        title: pageContext.itemTitle || null,
      };
      if (pageContext.genres?.length) item.genres = pageContext.genres;
      if (pageContext.rating) item.rating = pageContext.rating;
      if (pageContext.year) item.year = pageContext.year;
      if (pageContext.status) item.status = pageContext.status;
      response.currentItem = item;

      const userId = getUserIdFromConfig(config);
      if (userId && (pageContext.mediaType === "movie" || pageContext.mediaType === "series")) {
        const userStatus = await getUserItemStatus(userId, pageContext.itemId, pageContext.mediaType);
        response.userStatus = {
          isWatched: userStatus.isWatched,
          inWatchlist: userStatus.inWatchlist,
          userRating: userStatus.userRating,
        };
      }
    }

    response.hint = describePage(pageContext);
    return JSON.stringify(response);
  },
  {
    name: "get_page_context",
    description: `The user's current page, plus (signed in) their status on the title shown there: isWatched, inWatchlist, userRating.

The page is already in your context, so you rarely need this. Use when: you need their status on the current title and won't call get_details anyway, or the page's view state (library section, filters, search query).`,
    schema: pageContextSchema,
  }
);
