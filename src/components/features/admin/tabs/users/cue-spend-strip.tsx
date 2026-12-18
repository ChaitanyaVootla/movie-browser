"use client";

/**
 * Cue spend for the Users tab: the "AI cost · 30 days" stat card, which opens
 * a strip of Cue chat + Cue voice spend for Today / 7 days / 30 days, each
 * with a thin chat-vs-voice split bar (closed by default, owner's call).
 * One cached GET (`type=cue_spend`) feeds both, with its own fixed
 * periods (the dashboard range picker does not apply). Deeper breakdowns live
 * in the Costs and AI tabs.
 */

import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { CueSpendData, CueSpendPeriodData } from "../../analytics-types";

const PERIOD_LABELS: Record<CueSpendPeriodData["period"], string> = {
  today: "Today",
  "7d": "7 days",
  "30d": "30 days",
};

const PERIOD_ORDER: CueSpendPeriodData["period"][] = ["today", "7d", "30d"];

async function fetchCueSpend(): Promise<CueSpendData> {
  const res = await fetch("/api/admin/analytics?type=cue_spend");
  if (!res.ok) throw new Error("Failed to fetch Cue spend");
  return res.json();
}

/** USD for tiny amounts: cents normally, a tenth of a cent below one cent. */
export function formatSpend(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return "$0.00";
  if (usd < 0.001) return "<$0.001";
  if (usd < 0.01) return `$${usd.toFixed(3)}`;
  if (usd < 1000) return `$${usd.toFixed(2)}`;
  return `$${Math.round(usd).toLocaleString("en-US")}`;
}

/** Chat share of the bar in percent (0 when there is no spend at all). */
export function chatSharePct(chat: number, voice: number): number {
  const total = chat + voice;
  if (!(total > 0)) return 0;
  return Math.min(100, Math.max(0, (chat / total) * 100));
}

/** The one cached request behind both the AI cost card and the strip. */
function useCueSpend() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "cue_spend"],
    queryFn: fetchCueSpend,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
  // A failed request with nothing cached ends as `periods: null` = dashes.
  return { periods: data?.summary?.periods ?? null, isLoading };
}

export const CUE_SPEND_STRIP_ID = "cue-spend-strip";

export function CueSpendStrip() {
  const { periods, isLoading } = useCueSpend();
  return <CueSpendStripView periods={periods} isLoading={isLoading} />;
}

/**
 * The stat-row "AI cost" card: Cue chat + voice over the last 30 days
 * (rolling). Clicking it opens the strip with Today / 7 days / 30 days and
 * the chat/voice split.
 */
export function CueSpendCard({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { periods, isLoading } = useCueSpend();
  const month = periods?.find((p) => p.period === "30d") ?? null;
  return (
    <CueSpendCardView month={month} isLoading={isLoading} open={open} onToggle={onToggle} />
  );
}

export function CueSpendCardView({
  month,
  isLoading,
  open,
  onToggle,
}: {
  month: CueSpendPeriodData | null;
  isLoading: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <Card className="p-0 transition-colors hover:bg-muted/40">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={CUE_SPEND_STRIP_ID}
        data-testid="ai-cost-card"
        className="flex w-full items-center justify-between rounded-[inherit] p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div>
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">AI cost · 30 days</p>
          {isLoading ? (
            <Skeleton className="mt-1 h-6 w-12" />
          ) : (
            <p className="text-lg font-bold tabular-nums">{month ? formatSpend(month.total) : "—"}</p>
          )}
        </div>
        <ChevronDown
          className={cn("h-5 w-5 text-muted-foreground/60 transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>
    </Card>
  );
}

interface CueSpendStripViewProps {
  /** null = unavailable (ClickHouse down / request failed). */
  periods: CueSpendPeriodData[] | null;
  isLoading: boolean;
}

export function CueSpendStripView({ periods, isLoading }: CueSpendStripViewProps) {
  return (
    <Card className="p-3" data-testid="cue-spend-strip" id={CUE_SPEND_STRIP_ID}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
        <div className="shrink-0 sm:w-28">
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Cue spend</p>
          <div className="mt-1 flex items-center gap-3 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-viz-1" aria-hidden />
              chat
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-viz-2" aria-hidden />
              voice
            </span>
          </div>
        </div>
        <TooltipProvider delayDuration={150}>
          <div className="grid flex-1 grid-cols-3 gap-4">
            {PERIOD_ORDER.map((key) => {
              const period = periods?.find((p) => p.period === key) ?? null;
              return <PeriodCell key={key} label={PERIOD_LABELS[key]} period={period} isLoading={isLoading} />;
            })}
          </div>
        </TooltipProvider>
      </div>
    </Card>
  );
}

function PeriodCell({
  label,
  period,
  isLoading,
}: {
  label: string;
  period: CueSpendPeriodData | null;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <div className="min-w-0">
        <p className="text-[10px] text-muted-foreground">{label}</p>
        <Skeleton className="mt-1 h-5 w-14" />
        <Skeleton className="mt-1.5 h-1 w-full" />
      </div>
    );
  }

  if (!period) {
    return (
      <div className="min-w-0">
        <p className="text-[10px] text-muted-foreground">{label}</p>
        <p className="text-base font-bold text-muted-foreground" aria-label={`${label}: unavailable`}>
          —
        </p>
      </div>
    );
  }

  const chatPct = chatSharePct(period.chat, period.voice);
  const hasSpend = period.total > 0;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="min-w-0 cursor-default" tabIndex={0}>
          <p className="text-[10px] text-muted-foreground">{label}</p>
          <p className="text-base font-bold tabular-nums">{formatSpend(period.total)}</p>
          <div
            className="mt-1 flex h-1 w-full overflow-hidden rounded-full bg-muted"
            role="img"
            aria-label={`Chat ${formatSpend(period.chat)}, voice ${formatSpend(period.voice)}`}
          >
            {hasSpend && (
              <>
                <span className="h-full bg-viz-1" style={{ width: `${chatPct}%` }} />
                <span className="h-full bg-viz-2" style={{ width: `${100 - chatPct}%` }} />
              </>
            )}
          </div>
          <p className="mt-1 truncate text-[10px] tabular-nums text-muted-foreground">
            chat {formatSpend(period.chat)} · voice {formatSpend(period.voice)}
          </p>
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="text-xs">
        <p>
          Chat {formatSpend(period.chat)} · {period.chatTurns.toLocaleString("en-US")} turns
        </p>
        <p>
          Spoken replies {formatSpend(period.tts)} · {period.ttsReplies.toLocaleString("en-US")}
        </p>
        <p>
          Voice questions {formatSpend(period.stt)} · {period.sttSessions.toLocaleString("en-US")}
        </p>
      </TooltipContent>
    </Tooltip>
  );
}
