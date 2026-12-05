"use client";

import { useState } from "react";
import { Loader2, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useHistoryDismiss } from "@/hooks/use-history-dismiss";
import { useDiscoverPages } from "@/components/features/discover/use-discover-pages";
import { activeFilterCount, clearFilters, type BrowseParams } from "@/lib/browse/state";
import { cn } from "@/lib/utils";
import { FilterPanel, type FilterPanelProps } from "./filter-panel";
import { formatTitleCount } from "./browse-header";

/**
 * Phone filters: a drawer that edits a DRAFT. The old drawer applied (and
 * closed) on every tap, so picking two genres meant opening it twice. Here the
 * footer shows the draft's live count and applies everything at once.
 */
export function MobileFilters({
  params,
  onApply,
  ...panel
}: Omit<FilterPanelProps, "params" | "onChange"> & {
  params: BrowseParams;
  onApply: (next: BrowseParams) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<BrowseParams>(params);
  useHistoryDismiss(open, () => setOpen(false));

  const count = activeFilterCount(params);

  return (
    <>
      <Button
        variant="outline"
        className={cn("h-10 gap-2", count > 0 && "border-brand/60 text-brand")}
        onClick={() => {
          setDraft(params);
          setOpen(true);
        }}
      >
        <SlidersHorizontal className="size-4" aria-hidden />
        Filters
        {count > 0 && (
          <span className="flex size-5 items-center justify-center rounded-full bg-brand text-xs text-brand-foreground">
            {count}
          </span>
        )}
      </Button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="max-h-[92dvh]">
          <DrawerHeader className="flex-row items-center justify-between border-b py-3 text-left">
            <DrawerTitle>Filters</DrawerTitle>
            <DrawerDescription className="sr-only">Narrow down the titles shown.</DrawerDescription>
            {activeFilterCount(draft) > 0 && (
              <Button
                variant="ghost"
                className="h-10"
                onClick={() => setDraft(clearFilters(draft))}
              >
                Clear all
              </Button>
            )}
          </DrawerHeader>
          <div className="flex-1 overflow-y-auto overscroll-contain px-4">
            {open && <FilterPanel {...panel} params={draft} onChange={setDraft} />}
          </div>
          <div className="border-t px-4 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)]">
            {open && (
              <ApplyButton
                draft={draft}
                onApply={() => {
                  setOpen(false);
                  onApply(draft);
                }}
              />
            )}
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}

function ApplyButton({ draft, onApply }: { draft: BrowseParams; onApply: () => void }) {
  // Shares the grid's cache: applying shows the results already fetched here.
  const { totalResults, isInitialLoading, isPlaceholder } = useDiscoverPages(draft);
  const loading = isInitialLoading || isPlaceholder;
  return (
    <Button
      className="h-11 w-full bg-brand text-brand-foreground hover:bg-brand/90"
      onClick={onApply}
      disabled={!loading && totalResults === 0}
    >
      {loading ? (
        <>
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Show titles
        </>
      ) : totalResults === 0 ? (
        "Nothing matches these filters"
      ) : (
        `Show ${formatTitleCount(totalResults)}`
      )}
    </Button>
  );
}
