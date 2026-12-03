"use client";

import { useEffect, useState } from "react";
import { m } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useAnalytics } from "@/hooks/use-analytics";
import {
  Calendar,
  MapPin,
  Star,
  ExternalLink,
  Instagram,
  Twitter,
  Facebook,
  Youtube,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatLongDate } from "@/lib/release-state";
import { useToday } from "@/hooks/use-today";
import { TMDB_IMAGE_BASE, TMDB_PROFILE_SIZES } from "@/lib/constants";
import type { PersonHeroProps as PersonHeroData } from "@/types/client-props";

interface PersonHeroProps {
  person: PersonHeroData;
  /**
   * A backdrop (TMDB path) of the title the person is best known for. From
   * 1800px it fills the room right of the biography (it was empty there).
   */
  backdropPath?: string | null;
  /** The day the server rendered the page: the age in the cached HTML (see useToday). */
  ssrDay?: string;
  className?: string;
}

// Entrance animation must NOT hide already-painted content: framer serializes
// `initial="hidden"` (opacity: 0) into the SSR HTML, so on a full page load the
// fully server-rendered hero stayed invisible until hydration ran — seconds of
// blank black first paint (June 2026 visual audit). Track hydration with a
// module-level flag: false during SSR and the very first client render (content
// renders visible immediately), true afterwards (client-side navigations get
// the entrance animation).
let hasHydrated = false;

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: [0.25, 0.1, 0.25, 1] as const },
  },
};

/**
 * Age in whole years from calendar days ("YYYY-MM-DD"), to the death day or to
 * `today`. Pure: the page is cached for a day, so "today" comes from
 * `useToday(ssrDay)` (the render day in the HTML, the viewer's day after
 * mount) and is never read during render.
 */
export function calculateAge(
  birthday: string | null,
  deathday: string | null | undefined,
  today: string | null
): number | null {
  const end = deathday || today;
  if (!birthday || !end) return null;
  const [by, bm, bd] = birthday.split("-").map(Number);
  const [ey, em, ed] = end.split("-").map(Number);
  if (!by || !ey) return null;
  let age = ey - by;
  if ((em ?? 0) < (bm ?? 0) || ((em ?? 0) === (bm ?? 0) && (ed ?? 0) < (bd ?? 0))) age--;
  return age;
}

// Format date
// The calendar day as written. `new Date("1970-10-08").toLocaleDateString()`
// printed October 7 for every viewer west of UTC (the day parses as UTC
// midnight), and differed from the server's text at hydration.
function formatDate(dateStr: string | null): string | null {
  return formatLongDate(dateStr) || null;
}

/** A biography longer than this is clamped (CSS only: the full text is always in the HTML). */
const BIO_CLAMP_CHARS = 600;

// Gender label - reserved for future use
function _getGenderLabel(gender: number): string {
  switch (gender) {
    case 1:
      return "Female";
    case 2:
      return "Male";
    case 3:
      return "Non-binary";
    default:
      return "";
  }
}

export function PersonHero({ person, backdropPath, ssrDay, className }: PersonHeroProps) {
  const [isBioExpanded, setIsBioExpanded] = useState(false);
  // Captured once on mount: false on first load (SSR HTML already painted —
  // skip the animation), true on client-side navigations (animate in).
  const [animateEntrance] = useState(() => hasHydrated);
  useEffect(() => {
    hasHydrated = true;
  }, []);
  const { trackExternalLink } = useAnalytics();
  const today = useToday(ssrDay);
  const age = calculateAge(person.birthday, person.deathday, today);
  const formattedBirthday = formatDate(person.birthday);
  const formattedDeathday = formatDate(person.deathday);
  const isBioTruncated = (person.biography?.length ?? 0) > BIO_CLAMP_CHARS;

  // Get external links
  const externalIds = person.external_ids;
  const hasExternalLinks =
    externalIds?.instagram_id ||
    externalIds?.twitter_id ||
    externalIds?.facebook_id ||
    externalIds?.youtube_id ||
    person.homepage ||
    person.imdb_id;

  return (
    <section
      className={cn("relative bg-gradient-to-b from-background/50 to-background", className)}
    >
      {/* The backdrop of the best-known title, from 1800px only (narrower, the
          room right of the biography is under ~700px, a strip). It is a cell of
          the row, never under the text; 1280px at most, its source width. */}
      {backdropPath && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-[min(calc(100%-72ch-30rem),1280px)] min-[112.5rem]:block"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- decorative TMDB art (image optimization is off globally) */}
          <img
            src={`${TMDB_IMAGE_BASE}/w1280${backdropPath}`}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/40 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-background/60" />
        </div>
      )}
      <div className="relative px-4 md:px-8 lg:px-12 pt-[calc(env(safe-area-inset-top,0px)+1.5rem)] md:pt-20 pb-8 md:pb-12">
        <m.div
          className="flex flex-col md:flex-row gap-8 md:gap-12"
          variants={containerVariants}
          initial={animateEntrance ? "hidden" : false}
          animate="visible"
        >
          {/* Profile Image */}
          <m.div variants={itemVariants} className="flex-shrink-0 mx-auto md:mx-0">
            <div className="relative w-48 h-72 md:w-64 md:h-96 rounded-2xl overflow-hidden bg-muted shadow-2xl ring-1 ring-border">
              {person.profile_path ? (
                <Image
                  src={`${TMDB_IMAGE_BASE}/${TMDB_PROFILE_SIZES.large}${person.profile_path}`}
                  alt={`${person.name} profile photo`}
                  fill
                  className="object-cover object-top"
                  sizes="(max-width: 768px) 192px, 256px"
                  priority
                  unoptimized
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-muted to-muted/50">
                  <span className="text-5xl sm:text-6xl font-light text-muted-foreground/50">
                    {person.name.charAt(0)}
                  </span>
                </div>
              )}
            </div>
          </m.div>

          {/* Info Section: a reading measure (72ch), not the whole screen. The
              biography ran about 250 characters a line on a wide screen. */}
          <div className="flex-1 min-w-0 md:max-w-[72ch]">
            {/* Name */}
            <m.h1
              variants={itemVariants}
              className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-center md:text-left"
            >
              {person.name}
            </m.h1>

            {/* Known For Department */}
            {person.known_for_department && (
              <m.div variants={itemVariants} className="mt-2 text-center md:text-left">
                <Badge variant="secondary" className="text-sm">
                  {person.known_for_department}
                </Badge>
              </m.div>
            )}

            {/* Meta Info */}
            <m.div
              variants={itemVariants}
              className="mt-4 flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-2 text-sm text-muted-foreground"
            >
              {formattedBirthday && (
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4" />
                  <span>
                    {formattedBirthday}
                    {age !== null && !person.deathday && (
                      <span className="text-foreground/70"> ({age} years old)</span>
                    )}
                  </span>
                </div>
              )}
              {formattedDeathday && (
                <div className="flex items-center gap-1.5 text-muted-foreground/70">
                  <span>— {formattedDeathday}</span>
                  {age !== null && <span>({age} years old)</span>}
                </div>
              )}
              {person.place_of_birth && (
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" />
                  <span>{person.place_of_birth}</span>
                </div>
              )}
              {person.popularity > 0 && (
                <div className="flex items-center gap-1.5">
                  <Star className="h-4 w-4" />
                  <span>Popularity: {person.popularity.toFixed(0)}</span>
                </div>
              )}
            </m.div>

            {/* External Links */}
            {hasExternalLinks && (
              <m.div
                variants={itemVariants}
                className="mt-4 flex flex-wrap items-center justify-center md:justify-start gap-2"
              >
                {externalIds?.instagram_id && (
                  <Button variant="outline" size="sm" asChild className="h-9">
                    <Link
                      href={`https://instagram.com/${externalIds.instagram_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackExternalLink(`https://instagram.com/${externalIds.instagram_id}`, "instagram")}
                    >
                      <Instagram className="h-4 w-4 mr-1.5" />
                      Instagram
                    </Link>
                  </Button>
                )}
                {externalIds?.twitter_id && (
                  <Button variant="outline" size="sm" asChild className="h-9">
                    <Link
                      href={`https://twitter.com/${externalIds.twitter_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackExternalLink(`https://twitter.com/${externalIds.twitter_id}`, "twitter")}
                    >
                      <Twitter className="h-4 w-4 mr-1.5" />
                      Twitter
                    </Link>
                  </Button>
                )}
                {externalIds?.facebook_id && (
                  <Button variant="outline" size="sm" asChild className="h-9">
                    <Link
                      href={`https://facebook.com/${externalIds.facebook_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackExternalLink(`https://facebook.com/${externalIds.facebook_id}`, "facebook")}
                    >
                      <Facebook className="h-4 w-4 mr-1.5" />
                      Facebook
                    </Link>
                  </Button>
                )}
                {externalIds?.youtube_id && (
                  <Button variant="outline" size="sm" asChild className="h-9">
                    <Link
                      href={`https://youtube.com/${externalIds.youtube_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackExternalLink(`https://youtube.com/${externalIds.youtube_id}`, "youtube")}
                    >
                      <Youtube className="h-4 w-4 mr-1.5" />
                      YouTube
                    </Link>
                  </Button>
                )}
                {person.imdb_id && (
                  <Button variant="outline" size="sm" asChild className="h-9">
                    <Link
                      href={`https://imdb.com/name/${person.imdb_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackExternalLink(`https://imdb.com/name/${person.imdb_id}`, "imdb")}
                    >
                      <ExternalLink className="h-4 w-4 mr-1.5" />
                      IMDb
                    </Link>
                  </Button>
                )}
                {person.homepage && (
                  <Button variant="outline" size="sm" asChild className="h-9">
                    <Link
                      href={person.homepage}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackExternalLink(person.homepage!, "website")}
                    >
                      <ExternalLink className="h-4 w-4 mr-1.5" />
                      Website
                    </Link>
                  </Button>
                )}
              </m.div>
            )}

            {/* Biography */}
            {person.biography && (
              <m.div variants={itemVariants} className="mt-6">
                <h2 className="text-lg font-semibold mb-2">Biography</h2>
                {/* The FULL biography is always in the HTML (crawlers, no-JS
                    readers); a long one is clamped visually until "Read more". */}
                <p
                  id="person-bio"
                  className={cn(
                    "text-muted-foreground leading-relaxed whitespace-pre-line",
                    isBioTruncated && !isBioExpanded && "line-clamp-5"
                  )}
                >
                  {person.biography}
                </p>
                {isBioTruncated && (
                  <button
                    aria-expanded={isBioExpanded}
                    aria-controls="person-bio"
                    onClick={() => setIsBioExpanded(!isBioExpanded)}
                    className="mt-2 inline-flex items-center gap-1 text-sm text-primary hover:underline transition-colors"
                  >
                    {isBioExpanded ? (
                      <>
                        Show less
                        <ChevronUp className="h-4 w-4" />
                      </>
                    ) : (
                      <>
                        Read more
                        <ChevronDown className="h-4 w-4" />
                      </>
                    )}
                  </button>
                )}
              </m.div>
            )}

            {/* Also Known As */}
            {person.also_known_as && person.also_known_as.length > 0 && (
              <m.div variants={itemVariants} className="mt-4">
                <h3 className="text-sm font-medium text-muted-foreground mb-1.5">Also Known As</h3>
                <p className="text-sm text-muted-foreground/80">
                  {person.also_known_as.slice(0, 5).join(" • ")}
                </p>
              </m.div>
            )}
          </div>
        </m.div>
      </div>
    </section>
  );
}
