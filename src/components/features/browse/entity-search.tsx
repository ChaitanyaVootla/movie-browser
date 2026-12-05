"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useDebounce } from "@/hooks/use-debounce";
import { searchBrowseEntities, type BrowseEntity } from "@/server/actions/browse";

/**
 * Search TMDB keywords ("time travel", "heist") or studios and add them as
 * filters. Picked ones show as removable chips under the button.
 */
export function EntitySearch({
  kind,
  selected,
  names,
  onAdd,
  onRemove,
  buttonLabel,
  placeholder,
}: {
  kind: "keyword" | "company";
  selected: number[];
  names: Record<number, string>;
  onAdd: (entity: BrowseEntity) => void;
  onRemove: (id: number) => void;
  buttonLabel: string;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const debounced = useDebounce(query, 250);
  const q = debounced.trim();
  const { data, isFetching } = useQuery({
    queryKey: ["browse-entity-search", kind, q],
    queryFn: () => searchBrowseEntities(kind, q),
    enabled: q.length >= 2,
    staleTime: 10 * 60 * 1000,
  });
  const results = q.length >= 2 ? (data ?? []) : [];
  const loading = q.length >= 2 && isFetching;

  return (
    <div className="space-y-2">
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {selected.map((id) => (
            <li key={id}>
              <span className="inline-flex min-h-8 items-center gap-1 rounded-full bg-brand/15 pl-3 pr-1 text-xs font-medium text-brand ring-1 ring-brand/40">
                {names[id] ?? "…"}
                <button
                  type="button"
                  onClick={() => onRemove(id)}
                  aria-label={`Remove ${names[id] ?? "filter"}`}
                  className="flex size-6 items-center justify-center rounded-full hover:bg-brand/20"
                >
                  <X className="size-3" aria-hidden />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="h-10 md:h-8 w-full justify-start text-muted-foreground"
          >
            <Plus className="size-4" aria-hidden />
            {buttonLabel}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[var(--radix-popover-trigger-width)] min-w-64 p-0"
          align="start"
        >
          <Command shouldFilter={false}>
            <CommandInput placeholder={placeholder} value={query} onValueChange={setQuery} />
            <CommandList>
              {loading && (
                <div className="flex items-center justify-center py-4 text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                </div>
              )}
              {!loading && debounced.trim().length >= 2 && (
                <CommandEmpty>Nothing found for “{debounced.trim()}”.</CommandEmpty>
              )}
              {!loading && debounced.trim().length < 2 && (
                <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                  Type at least 2 letters.
                </p>
              )}
              {results.length > 0 && (
                <CommandGroup>
                  {results.map((r) => (
                    <CommandItem
                      key={r.id}
                      value={String(r.id)}
                      disabled={selected.includes(r.id)}
                      onSelect={() => {
                        onAdd(r);
                        setQuery("");
                        setOpen(false);
                      }}
                    >
                      <span className="truncate">{r.name}</span>
                      {r.detail && (
                        <span className="ml-auto text-xs text-muted-foreground">{r.detail}</span>
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
