import { Metadata } from "next";
import { notFound } from "next/navigation";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { getMediaPath, truncateAtWord } from "@/lib/utils";
import { breadcrumbList } from "@/lib/seo/jsonld";
import { getTopicByKey, getTopicMetaFromKey, ALL_TOPICS, THEME_DEFINITIONS } from "@/lib/topics";
import { discover, discoverBatch } from "@/server/actions/discover";
import type { DiscoverParams } from "@/lib/discover";
import { TopicDetailClient } from "./client";

// ISR: Revalidate every 30 minutes (matches discover cache TTL)
export const revalidate = 1800;

interface TopicPageProps {
  params: Promise<{
    topic: string;
  }>;
}

// Generate static params for pre-rendering popular topics
export async function generateStaticParams() {
  // Pre-render the first 50 topics
  return ALL_TOPICS.slice(0, 50).map((topic) => ({
    topic: topic.key,
  }));
}

// Generate metadata dynamically
export async function generateMetadata({ params }: TopicPageProps): Promise<Metadata> {
  const { topic: topicKey } = await params;
  const decodedKey = decodeURIComponent(topicKey);

  // Try to find in pre-defined topics first
  let topic = getTopicByKey(decodedKey);

  // If not found, try to parse and generate
  if (!topic) {
    topic = getTopicMetaFromKey(decodedKey, THEME_DEFINITIONS);
  }

  if (!topic) {
    return {
      title: "Topic Not Found",
    };
  }

  // Deterministic, topic-specific, 140-160 chars (Bing flags shorter ones as
  // thin). Keep the topic name's own casing — lowercasing mangles "TV"/"Sci-Fi".
  const description = truncateAtWord(
    `Discover the best ${topic.name} — ranked by rating and popularity, with trailers, streaming availability, reviews and spoiler-safe discussions.`,
    160,
  );

  // Legacy -movies and -shows URLs resolve to the same topic as -movie and -tv.
  const canonical = `${SITE_URL}/topics/${topic.key}`;
  return {
    // Layout template appends "- Movie Browser" — no brand suffix here
    title: topic.name,
    description,
    openGraph: {
      title: `${topic.name} | ${SITE_NAME}`,
      description,
      url: canonical,
      siteName: SITE_NAME,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${topic.name} | ${SITE_NAME}`,
      description,
    },
    alternates: { canonical },
  };
}

export default async function TopicPage({ params }: TopicPageProps) {
  const { topic: topicKey } = await params;
  const decodedKey = decodeURIComponent(topicKey);

  // Try to find in pre-defined topics first
  let topic = getTopicByKey(decodedKey);

  // If not found, try to parse and generate dynamically
  if (!topic) {
    topic = getTopicMetaFromKey(decodedKey, THEME_DEFINITIONS);
  }

  if (!topic) {
    notFound();
  }

  // Fetch initial results for the main topic
  const mainParams = topic.filterParams as Partial<DiscoverParams> & {
    media_type: "movie" | "tv";
  };

  const [initialResult, secondPage] = await Promise.all([
    discover({ ...mainParams, page: 1 }),
    discover({ ...mainParams, page: 2 }).catch(() => undefined),
  ]);

  // Fetch preview data for scroll variations (if any)
  const variationPreviews: Record<string, typeof initialResult> = {};

  if (topic.scrollVariations && topic.scrollVariations.length > 0) {
    const variationResults = await Promise.all(
      topic.scrollVariations
        .slice(0, 6)
        .map(
          async (variation: {
            key: string;
            name: string;
            filterParams: Partial<DiscoverParams>;
          }) => {
            try {
              const params = {
                ...mainParams,
                ...variation.filterParams,
              } as Partial<DiscoverParams> & { media_type: "movie" | "tv" };

              const result = await discoverBatch(params, 1);
              return { key: variation.key, result };
            } catch {
              return { key: variation.key, result: undefined };
            }
          }
        )
    );

    variationResults.forEach(({ key, result }) => {
      if (result) variationPreviews[key] = result;
    });
  }

  const breadcrumbs = breadcrumbList([
    { name: "Home", path: "/" },
    { name: "Topics", path: "/topics" },
    { name: topic.name },
  ]);

  // ItemList over the titles this page already server-renders (position + url
  // + name only — no extra fetches, ISR-safe).
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: topic.name,
    itemListElement: initialResult.results.slice(0, 20).map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: "title" in item ? item.title : item.name,
      url: `${SITE_URL}${getMediaPath(
        item.media_type === "movie" ? "movie" : "series",
        item.id,
        "title" in item ? item.title : item.name,
      )}`,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }}
      />
      <h1 className="sr-only">{topic.name} — movies and TV shows</h1>
      <TopicDetailClient
        topic={topic}
        initialResults={initialResult.results}
        secondPage={secondPage}
        totalPages={initialResult.totalPages}
        totalResults={initialResult.totalResults}
        variationPreviews={variationPreviews}
      />
    </>
  );
}
