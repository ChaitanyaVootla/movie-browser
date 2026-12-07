import type { Metadata } from "next";
import { PageMain } from "@/components/features/layout/page-main";
import { SectionHeading } from "@/components/features/layout/section-heading";
import {
  CONTROL_SET,
  CONTROL_SET_EXTRAS,
  type ControlSetEntry,
} from "@/lib/title-looks/control-set";
import { getTitleLook } from "@/lib/title-looks/registry";
import { getMediaPath } from "@/lib/utils";
import { ControlSetTable, type Row } from "./control-set-table";

export const metadata: Metadata = {
  title: "Top 100 control set",
  robots: { index: false, follow: false },
};

function hasFrozenLook(key: string): boolean {
  const [type, id] = key.split(":");
  return getTitleLook(type === "series" ? "series" : "movie", Number(id)) !== null;
}

function toRow(e: ControlSetEntry): Row {
  return {
    ...e,
    href: getMediaPath(
      e.key.startsWith("series:") ? "series" : "movie",
      Number(e.key.split(":")[1]),
      e.title
    ),
    frozen: hasFrozenLook(e.key),
  };
}

export default function TopControlSetPage() {
  const rows = CONTROL_SET.map(toRow);
  const extras = CONTROL_SET_EXTRAS.map(toRow);
  return (
    <PageMain className="max-w-[1100px] mx-auto">
      <h1 className="text-3xl font-semibold tracking-tight">Top 100 control set</h1>
      <p className="mt-2 max-w-3xl text-muted-foreground">
        The 75 most-voted movies and 25 most-voted series on TMDB. Titles flagged as custom
        candidates merit hand-made props. Review tool, not linked from the site.
      </p>
      <ControlSetTable rows={rows} />
      <SectionHeading className="mt-10">
        Also in the control set (curated, outside the top 100)
      </SectionHeading>
      <ControlSetTable rows={extras} showFilters={false} />
    </PageMain>
  );
}
