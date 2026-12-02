import type { Metadata } from "next";
import {
  ScopeYearRoute,
  scopeYearMetadata,
  type ScopeRouteParams,
} from "@/components/features/scope-year/scope-route";

/**
 * A language in a year, e.g. /language/telugu/2026. The whole page is shared with the
 * country route (components/features/scope-year); this file only names the scope
 * type and carries the ISR settings.
 *
 * ISR, viewer-agnostic, at most 26 TMDB calls cold, all cached for a day.
 * Rendered ON DEMAND, never at build time: `next build` in CI may have no
 * working TMDB key, and a page prerendered with no data would be served for a
 * day. An empty list still turns ISR on. No `loading.tsx` here: the 404 for an
 * unknown slug, an unknown year or a scope with too few films must be a real
 * status. See .claude/rules/feature-pages.md.
 */
export const revalidate = 86400;

export function generateStaticParams(): ScopeRouteParams[] {
  return [];
}

type Props = { params: Promise<ScopeRouteParams> };

export function generateMetadata({ params }: Props): Promise<Metadata> {
  return scopeYearMetadata("language", params);
}

export default function LanguageYearPage({ params }: Props) {
  return <ScopeYearRoute type="language" params={params} />;
}
