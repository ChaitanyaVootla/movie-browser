"use client";

import { useEffect } from "react";
import { create } from "zustand";
import type { ViewerHistory } from "@/components/features/media/viewer-state";
import type { HomeFeature } from "./types";
import { TOP_UP_COUNT, TOP_UP_PICK_RESERVE } from "./limits";

/*
 * The signed-in top-up for OUR PICKS (DESIGN.md -> Home page -> Fact lists and
 * our picks). The cached page carries one pool for everyone; a keen viewer has
 * seen most of it. When tonight's pick or Streaming now runs short after their
 * watched and disliked films are left out, ONE POST per page view fetches more
 * from deeper in the same pool (`getHomePickTopUp`), shared by both sections:
 * the first `PICK_RESERVE` films are the pick card's, the rest the row's, so
 * no film shows twice.
 */

/** Films reserved at the front of a top-up for the pick card (the pick and three alternates). */
export const PICK_RESERVE = TOP_UP_PICK_RESERVE;

/** How long one attempt may take before it counts as failed (a later answer is still taken). */
export const TOP_UP_DEADLINE_MS = 10000;
/** The pause before the one automatic retry. */
export const TOP_UP_RETRY_MS = 2000;
/** Attempts per page view (the first and one retry). A later mount of the page tries again. */
export const TOP_UP_ATTEMPTS = 2;

/**
 * - `idle`: nothing asked (guest, nothing short, or not yet).
 * - `loading`: an attempt (or the retry) is in flight.
 * - `done`: the server answered; `items` may be empty (then nothing unseen is left).
 * - `failed`: every attempt this mount failed or timed out. NOT the same as an
 *   empty answer: sections keep what they have and the next mount retries.
 */
export type TopUpStatus = "idle" | "loading" | "done" | "failed";

interface TopUpState {
  status: TopUpStatus;
  items: HomeFeature[];
  /** Ids the page shows anyway (registered by each section), left out of the top-up. */
  shown: Set<number>;
}

const useTopUpStore = create<TopUpState>(() => ({ status: "idle", items: [], shown: new Set() }));

/** For tests: forget the request made on this "page view". */
export function resetPicksTopUp(): void {
  useTopUpStore.setState({ status: "idle", items: [], shown: new Set() });
}

async function callAction(exclude: number[]): Promise<HomeFeature[]> {
  // Loaded on first use: guests and viewers with enough unseen films never fetch the action's module.
  const { getHomePickTopUp } = await import("@/server/actions/home-picks");
  const answer = await getHomePickTopUp({ exclude, count: TOP_UP_COUNT });
  // A server-side failure comes back as `ok: false`: a failure, never "nothing left".
  if (!answer.ok) throw new Error("top-up failed on the server");
  return answer.items;
}

function withDeadline<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("top-up deadline")), ms);
    promise.then(
      (v) => {
        window.clearTimeout(timer);
        resolve(v);
      },
      (e: unknown) => {
        window.clearTimeout(timer);
        reject(e);
      }
    );
  });
}

function request(history: ViewerHistory, attempt = 1): void {
  const { status, shown } = useTopUpStore.getState();
  if (attempt === 1 && status !== "idle") return;
  useTopUpStore.setState({ status: "loading" });
  const exclude = [...new Set([...history.seenOrDislikedMovieIds(), ...shown])].slice(0, 5000);
  const call = callAction(exclude);
  // A late answer (after the deadline, or while the retry runs) is still taken.
  call.then(
    (items) => {
      if (useTopUpStore.getState().status !== "done") useTopUpStore.setState({ status: "done", items });
    },
    () => undefined
  );
  withDeadline(call, TOP_UP_DEADLINE_MS).catch(() => {
    if (useTopUpStore.getState().status === "done") return;
    if (attempt < TOP_UP_ATTEMPTS) {
      window.setTimeout(() => {
        if (useTopUpStore.getState().status !== "done") request(history, attempt + 1);
      }, TOP_UP_RETRY_MS);
    } else {
      useTopUpStore.setState({ status: "failed" });
    }
  });
}

/**
 * The top-up, for a section that knows the viewer's history and whether it is
 * short (`need`). Registers the ids it already shows so the top-up skips them.
 * Never requests for guests (no history) or when nothing is short. A section
 * that mounts after an earlier mount's top-up FAILED (a client navigation back
 * to `/`, a hot reload) starts a fresh attempt; a `done` answer is reused.
 */
export function usePicksTopUp(
  history: ViewerHistory | null,
  need: boolean,
  shownIds: readonly number[]
): { status: TopUpStatus; items: HomeFeature[] } {
  const status = useTopUpStore((s) => s.status);
  const items = useTopUpStore((s) => s.items);
  useEffect(() => {
    if (useTopUpStore.getState().status === "failed") useTopUpStore.setState({ status: "idle" });
  }, []);
  useEffect(() => {
    const shown = useTopUpStore.getState().shown;
    for (const id of shownIds) shown.add(id);
  }, [shownIds]);
  useEffect(() => {
    if (!history || !need) return;
    // After the other sections' effects, so every section's `shown` ids are registered first.
    const id = window.setTimeout(() => request(history), 0);
    return () => window.clearTimeout(id);
  }, [history, need]);
  return { status, items };
}
