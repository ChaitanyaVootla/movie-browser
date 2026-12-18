/**
 * Web Extract Tool
 *
 * Extracts content from specific URLs via Tavily API.
 * Use after web_search finds relevant URLs that need full content (reviews, articles).
 *
 * Credit cost: 1 per 5 URLs (basic).
 */

import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { aiToolLogger } from "@/lib/logger";
import { tavilyExtract, TavilyConfigError } from "./tavily-client";

const MAX_CONTENT_LENGTH = 2000;
const MAX_URLS = 5;

const webExtractSchema = z.object({
  urls: z
    .array(z.string().url())
    .min(1)
    .max(MAX_URLS)
    .describe("URLs from web_search results"),
  extractDepth: z
    .enum(["basic", "advanced"])
    .optional()
    .describe("basic (default) or advanced"),
});

type WebExtractInput = z.infer<typeof webExtractSchema>;

/**
 * Truncate extracted content to a max length.
 */
function truncateContent(content: string, maxLength: number): string {
  if (content.length <= maxLength) return content;
  return content.slice(0, maxLength).trimEnd() + "...";
}

export const webExtractTool = tool(
  async (input: WebExtractInput) => {
    try {
      const urls = input.urls.slice(0, MAX_URLS);

      const response = await tavilyExtract({
        urls,
        extractDepth: input.extractDepth ?? "basic",
      });

      // Format successful extractions — truncate content to save tokens
      const results = (response.results || []).map((r) => ({
        url: r.url,
        content: truncateContent(r.rawContent || "", MAX_CONTENT_LENGTH),
        images: r.images?.slice(0, 5),
        favicon: r.favicon,
      }));

      // Include failed URLs so the agent knows what didn't work
      const failedUrls = (response.failedResults || []).map((f) => ({
        url: f.url,
        error: f.error,
      }));

      return JSON.stringify({
        extracted: results,
        failed: failedUrls,
        totalRequested: urls.length,
        totalExtracted: results.length,
        totalFailed: failedUrls.length,
      });
    } catch (error: unknown) {
      if (error instanceof TavilyConfigError) {
        return JSON.stringify({
          error: error.message,
          extracted: [],
          failed: input.urls.map((url) => ({ url, error: "API not configured" })),
        });
      }

      const message = error instanceof Error ? error.message : String(error);

      aiToolLogger.error({
        event: "tool_error",
        tool: "web_extract",
        urls: input.urls,
        error: message,
      });

      return JSON.stringify({
        error: "Content extraction failed. The URL may be inaccessible or blocking extraction.",
        extracted: [],
        failed: input.urls.map((url) => ({ url, error: message })),
      });
    }
  },
  {
    name: "web_extract",
    description: `Read the full text of URLs found by web_search (up to ${MAX_URLS}; about 2,000 characters each).

Use when: the web_search snippets aren't enough and one article (review, interview, report) has the answer.
Don't use when: the snippets already answer it. Keep extractDepth basic unless a page failed to extract.`,
    schema: webExtractSchema,
  }
);
