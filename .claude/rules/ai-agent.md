---
paths:
  - "src/server/ai/**/*.ts"
  - "src/hooks/use-chat-stream.ts"
  - "src/app/api/ai/chat/**"
---

# AI Agent (Cue)

## Architecture

LangGraph.js agent with MemorySaver checkpointer for multi-turn conversation persistence.

**Model**: Kimi K2.5 via AWS Bedrock (default) or OpenRouter (fallback). Knowledge cutoff: **June 2025**.

**Graph**: `agent` node -> conditional -> `tools` node -> loop back. Compiled with `MemorySaver` checkpointer. Recursion limit: 25.

**Key files**:
- `agent.ts` -- Graph definition, invokeAgent, per-invocation logging
- `prompts/system.ts` -- System prompt: how replies render, tag grammar, site map, ONE tool-routing list, a signed-in OR guest section, style + 5 short examples, then `# Current context` (user, region, local time, **current page**). Built per call by `getSystemPrompt(isAuthenticated, userContext, pageContext)`. The guest variant never names a personal tool (they aren't bound, see `tools/audience.ts`). Size is pinned by `system.test.ts` (Dec 2026: guest ~5.3k chars, signed-in ~6.4k; it was 19.0k / 23.5k)
- `page-context.ts` -- `describePage()`: one line about the current page, put in the system prompt AND returned as `get_page_context`'s hint, so "this movie" needs no tool round trip
- `reply-guards.ts` -- deterministic clean-up of the final reply in `getAgentResponse` (see Reply guards below)
- `tools/` -- 18 consolidated tools (search, smart_discover, get_trending, get_details, get_person, get_upcoming, get_page_context, get_user_profile, get_community_buzz, recommend_for_me, get_taste_detail, explain_title_fit, compare_taste, steer_recs, record_rec_feedback, navigate_to, web_search, web_extract)
- `invocation-budget.ts` -- per-invocation (= per user turn) write budgets for tools that act on the user's behalf (`record_rec_feedback` ≤ 5). Separate module so tools can import it without an agent.ts cycle; cleared in `cleanupInvocationContext`. No/"unknown" invocationId → refused.
- `chat-rate-limit.ts` -- in-memory per-IP (anon) / per-user (authed) sliding-window limits for `/api/ai/chat` (see below)
- `tools/tavily-client.ts` -- Shared Tavily API client with credit tracking, logging, and error handling
- `tools/user-profile.ts` -- Compact taste profile (top genres, recent watches, counts)
- `utils.ts` -- Shared helpers (getUserIdFromConfig, getUserContextFromConfig, getRegionFromConfig)
- `state.ts` -- LangGraph state annotation (PageContext, UserContext)
- `provider.ts` -- Bedrock/OpenRouter abstraction

## Checkpointer & Thread Lifecycle

- `MemorySaver` stores full state (messages + tool calls + tool results) per `thread_id`
- Frontend gets `threadId` from the first response's `done` event, sends it on subsequent turns
- With `threadId`: server only receives the new message, checkpointer restores full history
- Without `threadId`: server generates one, accepts optional `history[]` fallback
- `clearMessages()` in frontend resets `threadIdRef` -- next message starts a fresh thread
- State does NOT survive server restarts (acceptable for short-lived chat sessions)

## Per-Invocation Isolation

Each API call gets a unique `invocationId` (UUID) scoped in a `Map<string, InvocationContext>`. This isolates logging state (turn counts, token usage, tool timing) across concurrent requests. Cleaned up after each invocation completes.

- `invocationId` = per-request, for logging/metrics (ephemeral)
- `thread_id` = per-conversation, for checkpointer state (survives across turns)

## Context Passed to Agent

**UserContext** (built server-side, injected into state + configurable):
- `name` -- from NextAuth session
- `region` -- from `x-country-code` header (default "US")
- `currentTime` -- ISO timestamp
- `timezone` -- IANA timezone from client (e.g. "Asia/Kolkata"), used for accurate local time formatting

**PageContext** (sent from frontend):
- `path`, `mediaType`, `itemId`, `itemTitle` -- always sent
- `query` -- WHITELISTED query params of the current URL (Oct 2026), because view
  state lives in the URL now (`/library?tab=ratings&rating=loved`,
  `/discussions?tab=following`, `/search?q=&type=`). Per-route allowlist +
  length caps in `src/lib/ai-page-query.ts` (`pickPageQuery`), applied in
  `use-chat-stream.ts` at send time (reads `window.location` — the chat is in the
  root layout, so NO `useSearchParams`) AND re-applied in `/api/ai/chat` (the body
  is client-controlled). `get_page_context` echoes it and names the library tab in
  its hint (`describeLibraryView`). Add a route to the allowlist rather than
  forwarding the raw search string.
- `genres`, `rating`, `year`, `status` -- sent when on a detail page (from media context store)
- The page goes into the system prompt as one line (`describePage`, title text capped and newline-free since the body is client-controlled); `get_page_context` adds the user's status on the current item

**Tool configurable** (via `toolNodeWithContext`):
- `userId`, `pageContext`, `userContext`, `invocationId` -- all tools can access these

## Tool Rules

- **smart_discover** is the primary discovery tool -- handles filters, semantic search, similar-to, and user library in one call
- **get_user_profile** -- compact taste profile for open-ended recs ("what should I watch?"). Returns top genres, recent watches with timestamps, `currentlyWatching` (series + S#E# position via `getProgressShelf`), counts. Logged-in only; not bound for guests.
- **get_user_profile.taste** (Oct 2026, branch `feat/taste-recs`) -- FULL-scope taste summary from the taste service (`tools/taste-summary.ts`): top lifted moods/genres/keywords/directors/languages (adult-keyword filtered), axes 0-1 with their endpoint labels, clusters with a medoid id. Omitted when there is no profile yet. The description tells the model to talk about titles, never label the person (Fable rule).
- **recommend_for_me** (Oct 2026, branch `feat/taste-recs`) -- personal picks from `services/taste/recommend.ts` (`getRecommendationList`): unwatched / un-watchlisted / un-rated, each with a pre-phrased `reason` ("because they loved X" or a facet label like "Korean thrillers"), plus `basis` (`ok` | `cold_start` | `no_index`). Signed-in only; not bound for guests. Cached per taste version, no LLM inside. The prompt routes open-ended "what should I watch?" to it FIRST and constraint-led asks to smart_discover. Unit-tested with a mocked service (`recommend-for-me.test.ts`) — `yarn test:ai` was not run for it (needs Bedrock creds).
- **smart_discover `forMe`** (Oct 2026, branch `feat/taste-vectors`) -- signed-in + `semanticQuery`/`similarTo` only (ignored for guests and filter-only calls): the pool is widened to limit×4 (≤60), the user's exclusions (any watch/NOTE, watchlist, title rating, series progress — `fetchRecExclusions`) go in as `excludeIds`, then `services/taste/for-me.ts` re-ranks by `0.65·minmax(query sim) + 0.35·minmax(centered taste cosine vs the FULL centroid)` (`blendQueryTaste`, `src/lib/taste/rerank.ts`). Response carries `forMe: "applied" | "no_profile" | "error"` (`no_profile` also when the stored centroid's space has no matching current space, via `resolveStoredSpace`). `totalResults` is the FINAL count, not the widened pool. The exclusions also go INTO the ANN scan (`annExclusions` → `annSearch({ excludeIds })`); an outer-only filter starved heavy users. Prompt routes "a dark thriller I'd like" here; ignored for guests, and the guest prompt never mentions it. Tests: `smart-discover.for-me.test.ts`, `services/taste/for-me.test.ts`.
- **Taste tools v2** (Oct 2026, branch `taste-v2/c-cue`, spec `docs/superpowers/specs/2026-10-12-taste-experience-v2-design.md` §5). All signed-in only, deterministic (stored vectors + catalog joins, NO LLM, NO embedding call), `{ error }` JSON on failure, not bound for guests. Unit tests mock the services (one `*.test.ts` per tool).
  - **Guests are never SHOWN any personal tool** (`tools/audience.ts` `SIGNED_IN_ONLY_TOOLS`: these five + `get_user_profile` + `recommend_for_me`, applied at `bindTools` in `agentNode`). Prompt never-call lists did not work: Kimi called `explain_title_fit` / `steer_recs` for guests (Oct 12 2026) and `get_user_profile` / `recommend_for_me` for a guest "what should I watch tonight" (Dec 18 2026, a wasted ~10k-token model call each). The handlers still refuse a missing userId.
  - `yarn test:ai` evidence (dev DB :5436, `TEST_USER_ID=4` = `local_tester`): "would I like The Terminator?" → search → explain_title_fit → "closer to your taste than 44% of your own favourites… near The Matrix and Blade Runner"; "tune my picks to shorter and darker" → steer_recs → reply ends `[TUNE:under100,darker]`; "find something cinephile_ada and I would both like" → compare_taste({ picks: true }). The script reads `.env.local` from the CWD, and that file's DATABASE_URL is the PROD tunnel (:5433). In a worktree, symlink it temporarily and FORCE `DATABASE_URL=…5436` on the command line. dotenv never overrides a set variable. Remove the symlink afterwards (`unlink`).
  - **get_taste_detail** (`tools/taste-detail.ts`) -- FULL clusters (share, ≤12 member titles via `fetchTitleRefs`, adult-filtered; `thinnestCluster`), lifted facets with evidence titles, axes with captions, people. Adult-adjacent labels → `Cluster N`.
  - **explain_title_fit** (`tools/explain-fit.ts` → `services/taste/explain-fit.ts`) -- title embedding projected into the STORED space (`resolveStoredSpace`), cosine vs centroid / cluster means / the recommender's anchors (`foldSignals` top `REC_MAX_ANCHORS`), shared lifted facets, axis positions (popularity/year percentiles, AI mood). `verdictBucket` comes from `closerThanFavouritesPct` = share of the user's own favourites farther from the centroid (space-independent); falls back to `tasteWindow` with < 5 anchors. `excluded` = watched/rated/watchlisted/dismissed (`rec_feedback` read is try/caught). `not_found` = not in PG or adult.
  - **compare_taste** (`tools/compare-taste.ts`) -- PUBLIC both sides. Re-runs the `canViewTasteMatch` gate itself before ANY profile read (test pins: `showTaste=false` + mutual follow → denied, no profile read). Picks from `getCommonGroundPicks` (match.ts, workstream B). Deny → `not_available` + "don't speculate".
  - **steer_recs** (`tools/steer-recs.ts`) -- TuneParams fields; genre/language/mood NAMES resolve only against the user's own lifted values (slug tokens via `tuneValue`, e.g. `g:science-fiction`, `m:identity-and-memory` — the SAME values `userTuneChips` builds for the home Tune bar; `tone:*` moods are skipped because tone is its own param), everything else comes back in `ignored`. Normalized through `tokensToTune(tuneToTokens(…))` and returns `tuneTag` ready to paste. `seedTitle` → `getMoreLikeThisForUser`; otherwise `getHomeRecsForUser(userId, tune, { shuffle? })`.
  - **record_rec_feedback** (`tools/rec-feedback.ts`) -- explicit instruction only, ≤ 5 per turn (`invocation-budget.ts`), writes via `services/taste/rec-feedback.ts` (`recordRecFeedbackFor(userId, input, "cue")` / `undoRecFeedbackFor`) — the SAME path as the UI's Not-for-me, so the UI's Undo undoes it.
- **`[TUNE:…]` contract** -- the agent never touches UI. When the user asked to CHANGE their For-you row, `steer_recs`' `tuneTag` ends the reply (exactly one, closed vocabulary only). Client: `tune-tag-text.ts` strips it from display text in all three chat views (minimal, expanded, mobile drawer — each has its own render path); `tune-tag-slot.tsx` lazy-loads `tune-pill.tsx` only when a reply contains `[TUNE:` (the chat is in the root layout — keep its eager JS flat). The pill re-validates via `tokensToTune`/`tuneToTokens` (unknown dropped, cap 8), auto-dispatches `RECS_TUNE_EVENT` `{ tokens }` once for a LIVE reply on `/` (a reply that streamed while the view was mounted — restored history never auto-applies), tap re-applies, off `/` it links to `/?tune=…`. `cue_tune_applied` tracked. `pickPageQuery` forwards `tune` on `/` so `get_page_context` sees the current row state.
- **Entry points** -- `components/features/ai/cue-entry.tsx` `CueEntryButton` (pill/link, fires `cue_taste_entry` then `ai-chat-trigger`). `detail.prefill: true` opens the chat with the text in the input, focused, NOT sent (`use-chat-trigger.ts`; mobile focuses after the 520ms drawer animation via `useFocusOnSignal`). `prompts.ts` adds "Would I like this?" first on detail pages and For-you prompts on home when signed in AND `stores/taste-ui.ts` `hasProfile` (published by the home For-you island; no request).
- **get_community_buzz** -- site-native reception: rating histogram (`getRatingHistogram`), public reviews (`getPublicReviews` — anon tier ONLY: PUBLISHED + public + spoilerScope NONE), published comment counts. Strips `[[entity]]`/`[spoiler]` tokens before handing bodies to the LLM. Preferred over web_search for "what do people think of X". NEVER widen it past the anon-safe tier (spoiler-gate invariant).
- **get_page_context** -- the page itself is already in the system prompt (`describePage`), so this tool is only for the signed-in user's status on the current title (watched, watchlisted, rating) and the page's view state. Before Dec 2026 every "is this good?" spent a whole model call (~10k input tokens) on it.
- **web_search** / **web_extract** -- Tavily-powered live web tools. TMDB-first: agent exhausts TMDB tools before reaching for web search. Web search only for current events, box office, awards, reviews, post-June-2025 info.
- Tool descriptions must include "Use when" / "Don't use when" guidance
- Tools receive `userId`, `pageContext`, and `userContext` via `config.configurable` (injected by `toolNodeWithContext`)
- Use `getUserIdFromConfig()`, `getUserContextFromConfig()`, `getRegionFromConfig()` from `utils.ts` (get_details also uses the config region — do NOT reintroduce `getCountryCode()`/`headers()` into tools)
- All name-based parameters (genres, cast, keywords, providers) are resolved to IDs internally
- `navigate_to` is for explicit navigation requests only, not for showing info about a title. Destinations: movie/series/person (+`movie_discussions`/`series_discussions`) by id, `search` (query), `topic` (key), `spotlight` (index, or `key` = a universe slug or year from `FEATURES`; the description lists the keys from the registry), `profile` (username), and the static pages (home/browse/topics/discussions/watchlist/watching/diary/stats/library/lists/ratings/watched/notifications/settings). Path building lives ONLY in `buildNavigationPath()` (navigation.ts) — `extractNavigation` in agent.ts consumes it via `latestNavigation`, which reads ONLY the current turn (after the last user message). Until Dec 18 2026 it scanned the whole thread, so one "take me to X" re-offered "Go to page" on every later reply.
- `smart_discover` `watchRegion` is optional with no schema default and falls back to the user's region (`getRegionFromConfig`). The old `default("US")` meant a model passing "US" on purpose was overridden.
- Tool errors should say what to do next (`smart_discover` returns `{ error, hint }`), so the model doesn't retry the same call.
- `get_details` returns `aiContext` = the enrichment input minus its title, Overview and Details sections (`compactAIContext`), which repeat fields the tool already returns.

## Reply guards (`reply-guards.ts`, applied in `getAgentResponse`)

The prompt asks for these; Kimi K2.5 still does them now and then, so they are enforced in code (all unit-tested):
- `stripLeakedReasoning`: drops planning written as reply text ("The user is asking… Let me check…", raw tool fields). Seen Dec 18 2026 on a follow-up turn.
- `dropUnverifiedIds`: an id is trusted only if a tool in this thread returned it or it is the current page's title. Otherwise `[MOVIE:id:Title|…]` → `[MOVIE::Title|…]` (resolved by title in `resolve-media-tags.ts`), `[PERSON:id:…]` → `[PERSON::…]`, and RATINGS/WATCH/TRAILER with that id are dropped. Seen: a guest reply from memory with Prisoners as 152532 (it is 146233).
- `tidyTags`: removes exact repeat tags (two identical chips) and the "(1984)" year hint from cards that have an id.
The client parser (`src/lib/ai/parse-media-tags.ts`) also accepts `tv` for series in RATINGS/WATCH/TRAILER, `[TV:…]` cards, and `[SOURCE:url]` without a title (the host is shown). `toChatText` is the ONE text cleaner for all three chat views: tags out, markdown flattened (bold, italics, lists, headings, `[text](url)`), quotes in prose kept.

## Measuring cost (`scripts/measure-cue-tokens.ts`)

Runs a fixed set of real prompts WITH page context and with follow-ups on the same thread, and prints input/output tokens, cost, tools and the reply per turn (`--only=<key>`, `--json=<file>`, `TEST_USER_ID=<id>` for the signed-in cases). Run it before and after any prompt or tool change. Reads `.env.local` from the CWD, so run it from the main checkout with `--tsconfig <worktree>/tsconfig.json` and the worktree's script path; DB tools need the PG tunnel (`ssh -L 5433:localhost:5433` to the box). Dec 18 2026, same 10 turns: input 231.5k → ~126k tokens (−46%), $0.142 → ~$0.081. Each model call carries a fixed ~4.4k (guest) / ~5.5k (signed-in) tokens of prompt + tool schemas, so the number of tool rounds is the other big lever.

## Rate Limiting & Guest Access (Jul 2026)

`/api/ai/chat` is open to anonymous users BY DESIGN (guests get the full agent), but every
invocation costs real Bedrock tokens (~18-28k input tokens ≈ $0.01-0.02) and possibly Tavily
credits. Protections:
- **Server-side sliding windows** (`chat-rate-limit.ts`, unit-tested): anon 15/10min + 60/day
  per IP; authed 40/10min + 300/day per user. Returns 429 with a friendly message; the client
  hook surfaces it and (for anon) opens the sign-in dialog. In-memory (single PM2 process).
- The client `ANON_MESSAGE_LIMIT` (10, `use-chat-stream.ts`) is a UX nudge only — the server
  limit is the actual cost bound (the old client-only 3-message limit was trivially bypassable
  with direct POSTs).
- Request body is Zod-validated (message ≤4k chars, history ≤40 msgs, threadId uuid).
- **Site-wide daily spend cap (Dec 18 2026)** — `chat-budget.ts`, `CHAT_DAILY_USD_BUDGET`
  (default $5, UTC day). Per-visitor limits do not bound MANY IPs or accounts (100 rotating
  IPs × 60 guest turns × ~$0.015 ≈ $90/day; one signed-in user alone spent $3.82 on Dec 4).
  `invokeAgent` records each turn's real cost (failed turns too, from the model calls made
  before the throw); the route refuses with 429 `reason: "daily_budget"` once today's spend
  reaches the cap (checked BEFORE the per-visitor limit; the client shows the message and does
  NOT open the sign-in dialog for it). In-memory, so the first request after a restart seeds
  today's spend from ClickHouse `ai_usage` (2s timeout, fail open, retried after 5 min) — a
  deploy does not reset the cap. Log line `chat_daily_budget_reached`. Voice keeps its own caps
  (`TTS_DAILY_CHAR_BUDGET`, `STT_DAILY_SECONDS_BUDGET`, ~$1.20/day each).
- **Origin check** (`request-origin.ts`) on `/api/ai/chat`, `/api/ai/speak` and
  `/api/ai/voice/session`: `Origin` must equal the request's host or NEXT_PUBLIC_SITE_URL's,
  else 403. Stops other websites spending Cue through their visitors; a script can forge the
  header, so it is not the cost guard — the limits and caps are. Never call these endpoints
  from a script without an `Origin` header (it will 403).

## Web Search Credit Budget

- **1,000 credits/month** (Tavily free tier, no rollover)
- Basic search: 1 credit, advanced search: 2 credits
- Basic extract: 1 credit per 5 URLs
- Expected usage: ~70-140 credits/month (well within budget)
- Credit usage tracked in ClickHouse (`api_calls` with `service='tavily'`, `quota_cost` = credits)

## System Prompt

- Knowledge cutoff (June 2025) is stated explicitly -- agent uses tools for anything after
- **TMDB-first decision tree** -- explicit guidance to prefer TMDB tools (free, fast) over web search (costs credits)
- Region from user context drives streaming/upcoming defaults (auto-defaulted, not hardcoded US)
- **User status awareness** -- agent acknowledges watched/rated/watchlisted items
- **Time-aware recs** -- late night, weekend, seasonal guidance based on client timezone
- **Multi-turn patterns** -- refining queries, back-references, action limits (can't modify user data)
- **Error recovery** -- what to do when results are empty
- Tag format: `[MOVIE:id:title|desc]`, `[SERIES:id:title|desc]`, `[RATINGS:movie:id]`, etc.
- Web tags: `[SOURCE:url|title]` (citation pills with favicons), `[WEB_IMAGE:url|description]` (image cards with captions)
- Agent surfaces 2-4 best sources and 0-2 most relevant images per web search response
- IDs from tools: use exactly. IDs from knowledge: skip with `::` format + year hint
- Authenticated users get `hideWatched`, `hideDisliked`, `fromWatchlist`, `get_user_profile`
- `maxTokens: 1536` -- budget for text + multiple media tags + interactive tags

## Cost Tracking

Every agent invocation tracks token usage and cost to ClickHouse (`ai_usage` table):

- Per-turn token counts (input/output) accumulated in `InvocationContext`
- Final cost calculated via `calculateCost()` from `model-pricing.ts`
- Sent to ClickHouse via `trackAIUsage()` with `queryType: 'chat'`
- Pricing: Kimi K2.5 on Bedrock -- $0.60/1M input, $3.00/1M output (output corrected Jul 2026; was logged as $2.50/1M)

## Model Choice (reviewed Jul 2026 — keep Kimi K2.5 on Bedrock)

Kimi K2.5 stays the best fit: the persona/tone is the product differentiator, it's on Bedrock
in ap-south-1 (instance-profile IAM, no key management), tool calling works, and it's cheap
(~$0.01-0.02/invocation at 18-28k input tokens). As of Jul 2026: **K2.6 and K3 are NOT on
Bedrock** (K2.6 = OpenRouter/Moonshot only; K3 released 2026-07-16 at $3/$15 per 1M — 5x cost,
reasoning-heavy overkill for 1-2 sentence chat). Bedrock alternatives if cost ever matters:
GLM 4.7 ($0.60/$2.20), MiniMax M2.1 ($0.30/$1.20), GLM 4.7 Flash ($0.07/$0.40) — all would
need a tone A/B via the existing `BEDROCK_MODEL_ID` env var (+ a `model-pricing.ts` entry)
before switching. Re-check "K2.6/K3 on Bedrock" before any future model revisit.

## Testing (`yarn test:ai`)

- `scripts/test-ai-agent.ts` forces `USER_DATA_SOURCE=postgres` (the app is PG-only since GA).
  Without it, importing the agent graph pulls `lib/auth.ts` down the Mongo-adapter branch and
  tsx dies with `ERR_PACKAGE_PATH_NOT_EXPORTED` from `@auth/mongodb-adapter` (its package has
  no `exports` main). For the same reason `user-data.ts` and `auth.ts` lazy-`require` their
  Mongo implementations — do not reintroduce eager imports of `mongo/user-queries` or
  `@auth/mongodb-adapter` anywhere in the agent's import graph (goes away with Post-GA cleanup step 2).
- Point `DATABASE_URL` at the local dev DB (`...localhost:5436/moviebrowser`, seeded via
  `seed-social-demo.ts`) to exercise get_community_buzz / get_user_profile with real rows.
- **Vitest gotcha (cost a debug cycle):** `beforeEach(() => mockFn.mockReset())` RETURNS the mock, and vitest treats a function returned from `beforeEach` as a TEARDOWN hook — it calls the mock after the test. With a persistent `mockRejectedValue` that throws "inside" a passing test. Use a block body: `beforeEach(() => { mockFn.mockReset(); })`.
- System-prompt gotcha: Kimi parrots few-shot examples nearly verbatim and follows the LAST
  relevant instruction — prompt example phrases show up in production replies, and a guest
  restriction stated once early gets ignored if a later section still recommends the tool.

Tavily web search/extract calls tracked separately in `api_calls` table:
- `service: 'tavily'`, `endpoint: '/search'` or `'/extract'`
- `quota_cost` = credits consumed (1 for basic search, 2 for advanced, ceil(urls/5) for extract)
- Cost estimated via `estimateTavilyCost()` in `model-pricing.ts` ($0.008/credit on paid tier)

The unified cost dashboard (`/admin` -> Costs tab) aggregates agent costs alongside embeddings, LLM parsing, Lambda, and Tavily.

## Adding/Modifying Tools

1. Create tool in `tools/` using `tool()` from `@langchain/core/tools` with Zod schema
2. Write a thorough description with "Use when" / "Don't use when" / parameter guidance
3. Add to `allTools` array in `tools/index.ts`
4. Update system prompt's tool selection guide in `prompts/system.ts`
5. If tool needs user context, use `getUserIdFromConfig()`, `getUserContextFromConfig()`, or `getRegionFromConfig()` from `utils.ts`
