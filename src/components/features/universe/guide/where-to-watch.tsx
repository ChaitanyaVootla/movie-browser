"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";

export interface WatchProviderLite {
  id: number;
  name: string;
  logoUrl: string | null;
}

export interface WatchRow {
  key: string;
  href: string;
  title: string;
  releaseYear: number;
  /** Set for titles that are not out yet. */
  unreleasedLabel: string | null;
  stream: Record<string, WatchProviderLite[]>;
  rentOrBuy: Record<string, WatchProviderLite[]>;
}

const COUNTRY_NAMES: Record<string, string> = {
  US: "United States",
  IN: "India",
  GB: "United Kingdom",
};

function Logos({ providers }: { providers: WatchProviderLite[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {providers.slice(0, 5).map((provider) => (
        <li key={provider.id} title={provider.name}>
          {provider.logoUrl ? (
            <Image
              src={provider.logoUrl}
              alt={provider.name}
              width={32}
              height={32}
              unoptimized
              className="size-8 rounded-md"
            />
          ) : (
            <span className="rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
              {provider.name}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function WhereToWatch({ rows, countries }: { rows: WatchRow[]; countries: string[] }) {
  const [country, setCountry] = useState(countries[0] ?? "US");

  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Country" className="inline-flex rounded-full bg-muted p-1">
        {countries.map((code) => (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={country === code}
            onClick={() => setCountry(code)}
            className={cn(
              "min-h-10 rounded-full px-4 text-xs font-semibold transition-colors sm:text-sm",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              country === code
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {COUNTRY_NAMES[code] ?? code}
          </button>
        ))}
      </div>

      <ul className="divide-y divide-border border-y border-border">
        {rows.map((row) => {
          const stream = row.stream[country] ?? [];
          const rentOrBuy = row.rentOrBuy[country] ?? [];
          return (
            <li
              key={row.key}
              className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:items-center sm:gap-6"
            >
              <Link
                href={row.href}
                prefetch={false}
                className="rounded-sm text-sm font-semibold underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {row.title}{" "}
                <span className="font-normal text-muted-foreground">({row.releaseYear})</span>
              </Link>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-muted-foreground">
                {row.unreleasedLabel ? (
                  <span>{row.unreleasedLabel}</span>
                ) : stream.length > 0 ? (
                  <>
                    <span>Stream</span>
                    <Logos providers={stream} />
                  </>
                ) : rentOrBuy.length > 0 ? (
                  <>
                    <span>Rent or buy</span>
                    <Logos providers={rentOrBuy} />
                  </>
                ) : (
                  <span>Not available to stream in {COUNTRY_NAMES[country] ?? country}</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">Streaming availability from JustWatch, via TMDB.</p>
    </div>
  );
}
