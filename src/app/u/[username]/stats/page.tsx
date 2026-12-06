import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { getPublicStats as getPublicStatsBase } from "@/server/actions/profile";
import { PageMain } from "@/components/features/layout/page-main";
import { AccentScope } from "@/components/features/profile/accent-scope";
import { UserAvatar } from "@/components/features/profile/user-avatar";
import { Button } from "@/components/ui/button";
import { StatsReportView } from "@/components/features/stats/stats-report-view";
import { OwnerStatsNote } from "@/components/features/stats/owner-stats-note";
import { buildStatsReport } from "@/lib/stats/report";
import { SITE_NAME, SITE_URL } from "@/lib/constants";

const getPublicStats = cache(getPublicStatsBase);

// Same cache contract as /u/<name>: ISR + CDN, no viewer data in the HTML.
export const revalidate = 300;

export async function generateStaticParams(): Promise<{ username: string }[]> {
  return [];
}

interface StatsPageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: StatsPageProps): Promise<Metadata> {
  const { username } = await params;
  const page = await getPublicStats(username.toLowerCase());
  if (!page) notFound();
  return {
    title: { absolute: `${page.displayName}'s stats (@${page.username}) | ${SITE_NAME}` },
    description: `Hours watched, ratings, favourite genres, streaks and most-watched people for ${page.displayName} on ${SITE_NAME}.`,
    alternates: { canonical: `${SITE_URL}/u/${page.username}/stats` },
    // A thin derivative of the profile: crawl through it, don't index it.
    robots: { index: false, follow: true },
  };
}

const ON_IMAGE_BUTTON = "h-9 rounded-full border-white/20 bg-black/40 text-white backdrop-blur-sm hover:bg-black/60 hover:text-white";

export default async function PublicStatsPage({ params }: StatsPageProps) {
  const { username } = await params;
  const page = await getPublicStats(username.toLowerCase());
  if (!page) notFound();

  if (!page.isPublic || !page.snapshot) {
    return (
      <PageMain>
        <div className="mx-auto flex min-h-[50dvh] max-w-md flex-col items-center justify-center gap-3 text-center">
          <Lock className="h-8 w-8 text-muted-foreground" />
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">@{page.username}</h1>
          <p className="text-sm text-muted-foreground">This profile is private.</p>
        </div>
      </PageMain>
    );
  }

  const report = buildStatsReport(page.snapshot);
  return (
    <PageMain>
      <AccentScope accent={page.accent}>
        <StatsReportView
          report={report}
          title={`${page.displayName}'s stats`}
          avatar={
            <UserAvatar
              src={page.avatarUrl}
              name={page.displayName}
              crop={page.avatarCrop}
              accent={page.accent}
              className="size-10 flex-shrink-0 md:size-12"
            />
          }
          actions={
            <Button asChild variant="outline" size="sm" className={ON_IMAGE_BUTTON}>
              <Link href={`/u/${page.username}`}>
                <ArrowLeft className="size-4" />
                Profile
              </Link>
            </Button>
          }
          notice={<OwnerStatsNote username={page.username} />}
          empty={<p className="text-sm text-muted-foreground">Nothing logged publicly yet.</p>}
        />
      </AccentScope>
    </PageMain>
  );
}
