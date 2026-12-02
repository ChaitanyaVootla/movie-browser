import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { parseYear } from "@/components/features/year-review/lenses";
import { YearShell } from "@/components/features/year-review/year-shell";

/**
 * SPIKE (branch spike/universe-pages): shared wrapper for the year in review,
 * the hub and every lens page. Carries the palette, the display face and the
 * floating pill dock. No dynamic APIs here: these routes are ISR.
 */
export default async function YearLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ year: string }>;
}) {
  const year = parseYear((await params).year);
  if (year === null) notFound();
  return <YearShell year={year}>{children}</YearShell>;
}
