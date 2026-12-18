#!/usr/bin/env npx tsx
/**
 * Measure Cue's token cost on a fixed set of real prompts.
 *
 * Unlike `yarn test:ai`, each case carries the page context the chat would
 * send, and the follow-up cases reuse the thread (checkpointer history), so
 * the numbers match what a real chat turn costs.
 *
 *   npx tsx scripts/measure-cue-tokens.ts               # every case, guest
 *   TEST_USER_ID=4 npx tsx scripts/measure-cue-tokens.ts # signed-in cases too
 *   npx tsx scripts/measure-cue-tokens.ts --only=person  # one case by key
 *   --json=<file>  also write the results as JSON
 *
 * Reads `.env.local` from the CWD (AWS + TMDB + DATABASE_URL). Bedrock calls
 * cost real money (~$0.01-0.03 per case).
 */
import { config } from "dotenv";
import { writeFileSync } from "fs";
import { resolve } from "path";

config({ path: resolve(process.cwd(), ".env.local") });
process.env.USER_DATA_SOURCE ||= "postgres";
process.env.AI_DEBUG ||= "false";
process.env.LOG_LEVEL ||= "error";

interface Case {
  key: string;
  prompt: string;
  page: { path: string; mediaType?: "movie" | "series" | "person"; itemId?: number; itemTitle?: string };
  signedIn?: boolean;
  /** Follow-up prompts sent on the same thread. */
  followUps?: string[];
}

const CASES: Case[] = [
  {
    key: "detail",
    prompt: "Is this worth watching?",
    page: { path: "/movie/27205/inception", mediaType: "movie", itemId: 27205, itemTitle: "Inception" },
    followUps: ["where can I stream it?"],
  },
  { key: "tonight", prompt: "what should I watch tonight", page: { path: "/" }, followUps: ["something shorter and lighter"] },
  { key: "person", prompt: "What else has Florence Pugh been in?", page: { path: "/" } },
  { key: "navigate", prompt: "take me to the discussion for Dune: Part Two", page: { path: "/browse" } },
  { key: "web", prompt: "how much has Avatar: Fire and Ash made at the box office?", page: { path: "/" } },
  {
    key: "detail-me",
    prompt: "would I like this one?",
    page: { path: "/series/1396/breaking-bad", mediaType: "series", itemId: 1396, itemTitle: "Breaking Bad" },
    signedIn: true,
  },
  { key: "taste", prompt: "would I like The Terminator?", page: { path: "/" }, signedIn: true },
  { key: "tonight-me", prompt: "what should I watch tonight", page: { path: "/" }, signedIn: true },
];

interface TurnResult {
  prompt: string;
  calls: number;
  inputTokens: number[];
  outputTokens: number;
  costUsd: number;
  tools: string[];
  toolResultChars: number;
  response: string;
  ms: number;
}

async function main() {
  const args = process.argv.slice(2);
  const only = args.find((a) => a.startsWith("--only="))?.slice(7);
  const jsonOut = args.find((a) => a.startsWith("--json="))?.slice(7);
  const userId = process.env.TEST_USER_ID || null;

  const { invokeAgent, getAgentResponse } = await import("../src/server/ai");
  
  const results: Record<string, TurnResult[]> = {};
  for (const c of CASES) {
    if (only && c.key !== only) continue;
    if (c.signedIn && !userId) {
      console.log(`- ${c.key}: skipped (set TEST_USER_ID)`);
      continue;
    }
    const threadId = crypto.randomUUID();
    const prompts = [c.prompt, ...(c.followUps ?? [])];
    const turns: TurnResult[] = [];
    let seen = 0;
    for (const [i, prompt] of prompts.entries()) {
      const t0 = Date.now();
      const state = await invokeAgent(
        prompt,
        c.signedIn ? userId : null,
        [],
        c.page,
        { name: c.signedIn ? "Tester" : undefined, region: "US", currentTime: new Date().toISOString(), timezone: "America/New_York" },
        // Same thread every turn: an empty checkpoint on turn one, restored history after.
        threadId
      );
      const usage = state._debugLogs?.usage;
      const fresh = state.messages.slice(seen);
      seen = state.messages.length;
      const tools = fresh.flatMap((m) => ("tool_calls" in m && Array.isArray(m.tool_calls) ? m.tool_calls.map((t: { name: string }) => t.name) : []));
      const toolResultChars = fresh
        .filter((m) => m.getType() === "tool")
        .reduce((n, m) => n + (typeof m.content === "string" ? m.content.length : JSON.stringify(m.content).length), 0);
      const perCall = (state._debugLogs?.turns ?? []).length;
      const r: TurnResult = {
        prompt,
        calls: perCall,
        inputTokens: [usage?.inputTokens ?? 0],
        outputTokens: usage?.outputTokens ?? 0,
        costUsd: usage?.totalCost ?? 0,
        tools,
        toolResultChars,
        response: getAgentResponse(state),
        ms: Date.now() - t0,
      };
      turns.push(r);
      console.log(
        `\n[${c.key}#${i}] "${prompt}"\n  in=${r.inputTokens[0]} out=${r.outputTokens} $${r.costUsd.toFixed(4)} ` +
          `tools=[${tools.join(", ")}] toolChars=${toolResultChars} ${r.ms}ms\n  → ${r.response.replace(/\n/g, " ⏎ ")}`
      );
    }
    results[c.key] = turns;
  }

  const all = Object.values(results).flat();
  const sumIn = all.reduce((n, r) => n + r.inputTokens[0], 0);
  const sumOut = all.reduce((n, r) => n + r.outputTokens, 0);
  const sumCost = all.reduce((n, r) => n + r.costUsd, 0);
  console.log(`\nTOTAL ${all.length} turns: in=${sumIn} out=${sumOut} $${sumCost.toFixed(4)} (avg in ${Math.round(sumIn / Math.max(1, all.length))})`);
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify(results, null, 2));
  process.exit(0);
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
