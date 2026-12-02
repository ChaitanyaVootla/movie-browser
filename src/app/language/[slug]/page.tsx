import type { Metadata } from "next";
import { redirectToLatestYear } from "@/components/features/scope-year/scope-route";

/**
 * /language/{slug} with no year: on to that language's latest year with a page.
 * Decided in generateMetadata so the redirect (or the 404 for an unknown slug)
 * is the response's real status. Re-decided daily: the latest year changes.
 */
export const revalidate = 86400;

export function generateStaticParams(): { slug: string }[] {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return redirectToLatestYear("language", (await params).slug);
}

export default async function LanguageLatestPage({ params }: Props) {
  return redirectToLatestYear("language", (await params).slug);
}
