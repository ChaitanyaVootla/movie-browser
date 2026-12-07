import type { Metadata } from "next";
import {
  CONTROL_SET,
  CONTROL_SET_EXTRAS,
  type ControlSetEntry,
} from "@/lib/title-looks/control-set";
import { getTitleLook } from "@/lib/title-looks/registry";
import { getMediaPath } from "@/lib/utils";
import { ControlSetBrowser, type Row } from "./control-set-browser";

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

/** Review tool, not linked from the site: list on the left, the real page on the right. */
export default function TopControlSetPage() {
  return (
    <ControlSetBrowser rows={CONTROL_SET.map(toRow)} extras={CONTROL_SET_EXTRAS.map(toRow)} />
  );
}
