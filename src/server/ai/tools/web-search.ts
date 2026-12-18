/**
 * Web Search Tool
 *
 * Searches the live web via Tavily API for information that TMDB tools can't provide:
 * box office data, awards, reviews, industry news, events after the model's knowledge cutoff.
 *
 * Credit cost: 1 (basic) or 2 (advanced) per search.
 */

import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { aiToolLogger } from "@/lib/logger";
import { tavilySearch, TavilyConfigError } from "./tavily-client";

const MAX_CONTENT_LENGTH = 200;
const MAX_RESULTS = 5;

const webSearchSchema = z.object({
  query: z.string().describe("Specific query"),
  searchDepth: z
    .enum(["basic", "advanced"])
    .optional()
    .describe("basic (default, 1 credit) or advanced (2 credits)"),
  topic: z
    .enum(["general", "news", "finance"])
    .optional()
    .describe("news for current events and awards, finance for box office, else general"),
  timeRange: z
    .enum(["day", "week", "month", "year"])
    .optional()
    .describe("Only results from this period, for 'latest' asks"),
  includeDomains: z
    .array(z.string())
    .optional()
    .describe("e.g. ['variety.com', 'deadline.com']"),
  excludeDomains: z
    .array(z.string())
    .optional()
    ,
});

type WebSearchInput = z.infer<typeof webSearchSchema>;

/**
 * Truncate content to a max length, appending ellipsis if truncated.
 */
function truncateContent(content: string, maxLength: number): string {
  if (content.length <= maxLength) return content;
  return content.slice(0, maxLength).trimEnd() + "...";
}

export const webSearchTool = tool(
  async (input: WebSearchInput) => {
    try {
      const response = await tavilySearch({
        query: input.query,
        searchDepth: input.searchDepth ?? "basic",
        topic: input.topic ?? "general",
        timeRange: input.timeRange,
        includeDomains: input.includeDomains,
        excludeDomains: input.excludeDomains,
      });

      // Format results for the LLM — truncate content to save tokens
      const results = (response.results || []).slice(0, MAX_RESULTS).map((r) => ({
        title: r.title,
        url: r.url,
        content: truncateContent(r.content || "", MAX_CONTENT_LENGTH),
        score: r.score,
        favicon: r.favicon,
      }));

      return JSON.stringify({
        query: input.query,
        answer: response.answer || null,
        resultCount: results.length,
        results,
        images: (response.images || []).slice(0, 5),
      });
    } catch (error: unknown) {
      if (error instanceof TavilyConfigError) {
        return JSON.stringify({
          error: error.message,
          query: input.query,
          results: [],
        });
      }

      const message = error instanceof Error ? error.message : String(error);
      const isRateLimit = message.includes("429") || message.toLowerCase().includes("rate limit");

      aiToolLogger.error({
        event: "tool_error",
        tool: "web_search",
        query: input.query,
        error: message,
      });

      return JSON.stringify({
        error: isRateLimit
          ? "Web search rate limit reached. Try again later or use TMDB tools instead."
          : "Web search failed. Try rephrasing your query or using TMDB tools.",
        query: input.query,
        results: [],
      });
    }
  },
  {
    name: "web_search",
    description: `Search the live web.

Use when: box office, awards, news, cast announcements, reviews from the press, anything after June 2025 the catalog tools can't answer.
Don't use when: discovery, ratings, streaming, trending or upcoming titles (the catalog tools are free and faster).

Costs credits. ONE basic search is usually enough: answer from its answer and snippets. Search again (or use web_extract) only if the first result missed the question. Be specific ("Best Picture Oscar 2026", not "oscars").
Returns a short answer, up to 5 results (title, url, snippet) and images with descriptions. Cite 2-4 with [SOURCE:url|Site name], preferring trade press and data sources (Variety, Deadline, THR, Box Office Mojo, The Numbers) over aggregators, forums or betting markets.`,
    schema: webSearchSchema,
  }
);
