import type { ReactNode } from "react";
import { BarChart3 } from "lucide-react";
import { formatLongDate } from "@/lib/release-state";
import type { StatsReport } from "@/lib/stats/report";
import { StatsHero } from "./stats-hero";
import { ActivitySection, RatingsSection, TasteSection } from "./stats-sections";
import { FilmsSection, PeopleSection, RewatchSection, ShowsSection } from "./stats-titles";

/**
 * The whole stats report, shared by `/stats` (the owner, private watches
 * included) and `/u/<name>/stats` (the public projection). Server component,
 * zero JS of its own; the poster tiles are the site's client cards.
 */
export function StatsReportView({
  report,
  title,
  avatar,
  actions,
  empty,
  notice,
}: {
  report: StatsReport;
  title: string;
  avatar?: ReactNode;
  actions?: ReactNode;
  /** What to show when nothing is logged (a call to action, or a plain line). */
  empty: ReactNode;
  /** A line under the hero (the owner's "visitors see this" note). */
  notice?: ReactNode;
}) {
  return (
    <div className="w-full space-y-8 md:space-y-10">
      <StatsHero report={report} title={title} avatar={avatar} actions={actions} />
      {notice}
      {!report.hasActivity ? (
        <div className="rounded-xl border border-dashed bg-card/50 px-4 py-10 text-center">
          <BarChart3 className="mx-auto mb-3 h-8 w-8 text-muted-foreground/60" />
          {empty}
        </div>
      ) : (
        <>
          <ActivitySection report={report} />
          <RatingsSection report={report} />
          <TasteSection report={report} />
          <ShowsSection report={report} />
          <FilmsSection report={report} />
          <RewatchSection report={report} />
          <PeopleSection report={report} />
          <p className="text-xs font-medium text-muted-foreground">
            Updated {formatLongDate(report.asOf)}. Hours use each film&apos;s and episode&apos;s runtime; days and streaks follow the dates in the diary.
          </p>
        </>
      )}
    </div>
  );
}
