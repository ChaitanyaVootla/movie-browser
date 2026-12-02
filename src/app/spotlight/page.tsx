import type { Metadata } from "next";
import Link from "next/link";
import { FeatureCard } from "@/components/features/features/feature-card";
import { PageMain } from "@/components/features/layout/page-main";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { SITE_NAME, SITE_URL } from "@/lib/constants";
import { SPOTLIGHT_PATH } from "@/lib/features/paths";
import { SCOPE_COUNTS } from "@/lib/features/scope-counts.generated";
import { SCOPE_SITEMAP_YEARS, scopePath, scopesWithPage, type Scope } from "@/lib/features/scopes";
import { groupFeatures, toFeatureCard, type FeaturePage } from "@/lib/features/registry";
import { breadcrumbList } from "@/lib/seo/jsonld";

/**
 * Index of the feature pages (universe guides, year in review).
 * Static: it reads the registry and nothing else (no TMDB, no database, no
 * viewer). Revalidated daily only because the order depends on the date.
 */
export const revalidate = 86400;

const TITLE = "Spotlight";
const DESCRIPTION =
  "Guides to film and TV universes and the year in review: watch orders, cast and characters, box office, top TMDB scores and more.";
const URL = `${SITE_URL}${SPOTLIGHT_PATH}`;

export const metadata: Metadata = {
  // The layout template appends the site name.
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: {
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    url: URL,
    siteName: SITE_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
  },
};

function FeatureGrid({ features }: { features: FeaturePage[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 md:gap-6">
      {features.map((feature) => (
        <FeatureCard
          key={feature.id}
          feature={toFeatureCard(feature)}
          subpages={feature.subpages.map(({ href, title }) => ({ href, title }))}
        />
      ))}
    </div>
  );
}

/**
 * The newest year the snapshot has counts for: the directory lists only
 * countries and languages known to have a page that year (no dead links, no
 * TMDB call from this page).
 */
const DIRECTORY_YEAR = [...SCOPE_SITEMAP_YEARS]
  .sort((a, b) => b - a)
  .find((year) => SCOPE_COUNTS[year] !== undefined);

function ScopeDirectory({
  heading,
  blurb,
  scopes,
  year,
}: {
  heading: string;
  blurb: string;
  scopes: Scope[];
  year: number;
}) {
  if (scopes.length === 0) return null;
  return (
    <section className="space-y-2">
      <SectionHeading>{heading}</SectionHeading>
      <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">{blurb}</p>
      <ul className="flex flex-wrap gap-x-4">
        {scopes.map((scope) => (
          <li key={scope.slug}>
            <Link
              href={scopePath(scope, year)}
              prefetch={false}
              className="inline-flex min-h-10 items-center rounded-sm text-sm font-medium text-foreground/85 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {scope.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function SpotlightPage() {
  // Most timely first, in both groups.
  const { timely, evergreen } = groupFeatures();
  const features = [...timely, ...evergreen];

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: TITLE,
    numberOfItems: features.length,
    itemListElement: features.map((feature, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: feature.title,
      url: `${SITE_URL}${feature.href}`,
    })),
  };
  const breadcrumbs = breadcrumbList([{ name: "Home", path: "/" }, { name: TITLE }]);

  return (
    <PageMain>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />

      <header className="max-w-2xl space-y-2">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{TITLE}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Longer looks at one universe or one year. Each page is built from the same catalogue as
          the rest of the site and links back to every film, series and person it mentions.
        </p>
      </header>

      <div className="mt-8 space-y-8 md:space-y-10">
        {timely.length > 0 && (
          <section className="space-y-4">
            <SectionHeading>Right now</SectionHeading>
            <FeatureGrid features={timely} />
          </section>
        )}
        {evergreen.length > 0 && (
          <section className="space-y-4">
            <SectionHeading>Any time</SectionHeading>
            <FeatureGrid features={evergreen} />
          </section>
        )}
        {DIRECTORY_YEAR !== undefined && (
          <>
            <ScopeDirectory
              heading={`By country, ${DIRECTORY_YEAR}`}
              blurb={`One country's films of ${DIRECTORY_YEAR}: its cinema releases as listed on TMDB, the top films, the languages they are in and the series that premiered. Every page has a switcher to other years, back to 1970.`}
              scopes={scopesWithPage("country", SCOPE_COUNTS[DIRECTORY_YEAR])}
              year={DIRECTORY_YEAR}
            />
            <ScopeDirectory
              heading={`By language, ${DIRECTORY_YEAR}`}
              blurb={`The films of ${DIRECTORY_YEAR} in one language, from every country that made them.`}
              scopes={scopesWithPage("language", SCOPE_COUNTS[DIRECTORY_YEAR])}
              year={DIRECTORY_YEAR}
            />
          </>
        )}
      </div>
    </PageMain>
  );
}
