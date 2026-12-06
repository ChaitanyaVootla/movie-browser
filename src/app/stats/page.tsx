import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, Globe, Lock } from "lucide-react";
import { auth } from "@/lib/auth";
import { getUserStats } from "@/server/actions/tracking";
import { PageMain } from "@/components/features/layout/page-main";
import { SignInButton } from "@/components/features/auth";
import { Button } from "@/components/ui/button";
import { StatsReportView } from "@/components/features/stats/stats-report-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  // Layout template appends "- Movie Browser" — no brand suffix here
  title: "Stats",
  description: "Your watching stats: hours, ratings, genres, streaks and the people you watch most. Free.",
};

const ON_IMAGE_BUTTON = "h-9 rounded-full border-white/20 bg-black/40 text-white backdrop-blur-sm hover:bg-black/60 hover:text-white";

export default async function StatsPage() {
  const session = await auth();

  if (!session?.user) {
    return (
      <PageMain>
        <div className="mx-auto flex min-h-[50dvh] max-w-md flex-col items-center justify-center gap-3 text-center">
          <BarChart3 className="h-8 w-8 text-muted-foreground" />
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Stats</h1>
          <p className="text-sm text-muted-foreground">
            Log what you watch and see your hours, ratings, favourite genres, streaks and the actors you
            keep coming back to. Every stat here is free.
          </p>
          <SignInButton message="Sign in to see your watching stats" className="mt-1" />
        </div>
      </PageMain>
    );
  }

  const { report, username, isPublic } = await getUserStats();
  const publicHref = username && isPublic ? `/u/${username}/stats` : null;

  return (
    <PageMain>
      <StatsReportView
        report={report}
        title="Your stats"
        actions={
          publicHref ? (
            <Button asChild variant="outline" size="sm" className={ON_IMAGE_BUTTON}>
              <Link href={publicHref}>
                <Globe className="size-4" />
                Public page
              </Link>
            </Button>
          ) : null
        }
        notice={
          report.hasActivity ? (
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <Lock className="mt-0.5 size-4 flex-shrink-0" />
              {publicHref ? (
                <span>
                  Private diary entries count here. Your{" "}
                  <Link href={publicHref} className="font-medium text-foreground underline-offset-4 hover:underline">
                    public stats page
                  </Link>{" "}
                  leaves them out.
                </span>
              ) : (
                <span>Only you can see this page.</span>
              )}
            </p>
          ) : null
        }
        empty={
          <>
            <p className="mx-auto max-w-sm text-sm text-muted-foreground">
              Your activity, ratings, taste and most-watched people appear here once you start logging.
              Mark a few films watched to get going.
            </p>
            <Button asChild className="mt-4">
              <Link href="/browse">Find something to watch</Link>
            </Button>
          </>
        }
      />
    </PageMain>
  );
}
