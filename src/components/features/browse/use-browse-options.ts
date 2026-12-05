"use client";

import { useQuery } from "@tanstack/react-query";
import type { BrowseOptions } from "@/server/services/browse-options";
import type { MediaKind } from "@/lib/browse/options";

/** Services for a region + studios/networks, from the edge-cached GET endpoint. */
export function useBrowseOptions(media: MediaKind, region: string) {
  return useQuery<BrowseOptions>({
    queryKey: ["browse-options", media, region],
    queryFn: async () => {
      const res = await fetch(`/browse/options?region=${region}&type=${media}`, {
        headers: { accept: "application/json" },
      });
      if (!res.ok) throw new Error(`browse options ${res.status}`);
      return (await res.json()) as BrowseOptions;
    },
    enabled: /^[A-Z]{2}$/.test(region),
    staleTime: 60 * 60 * 1000,
    gcTime: 2 * 60 * 60 * 1000,
  });
}
