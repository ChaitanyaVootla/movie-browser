"use client";

import { Check, GalleryHorizontalEnd, LayoutGrid, List, type LucideIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMounted } from "@/hooks/use-mounted";
import { cn } from "@/lib/utils";
import {
  selectBrowseLayout,
  selectCardDisplayMode,
  usePreferencesStore,
} from "@/stores/preferences";

/**
 * How /browse shows its results: posters, wide cards (the site-wide card
 * preference, so the choice carries to every grid), or the detailed list
 * (browse only). Until mount the server's default (posters) shows, so the
 * HTML and hydration agree.
 */
export type BrowseView = "poster" | "wide" | "details";

const VIEWS: { key: BrowseView; label: string; Icon: LucideIcon }[] = [
  { key: "poster", label: "Posters", Icon: LayoutGrid },
  { key: "wide", label: "Wide cards", Icon: GalleryHorizontalEnd },
  { key: "details", label: "Details", Icon: List },
];

export function useBrowseView(): [BrowseView, (view: BrowseView) => void] {
  const mounted = useMounted();
  const layout = usePreferencesStore(selectBrowseLayout);
  const card = usePreferencesStore(selectCardDisplayMode);
  const setLayout = usePreferencesStore((s) => s.setBrowseLayout);
  const setCard = usePreferencesStore((s) => s.setCardDisplayMode);
  const view: BrowseView = !mounted ? "poster" : layout === "details" ? "details" : card;
  const set = (next: BrowseView) => {
    if (next === "details") {
      setLayout("details");
    } else {
      setLayout("cards");
      setCard(next);
    }
  };
  return [view, set];
}

/** Desktop: three icon buttons beside the sort. */
export function ViewSwitch({ className }: { className?: string }) {
  const [view, setView] = useBrowseView();
  return (
    <div
      role="group"
      aria-label="Show results as"
      className={cn("inline-flex items-center rounded-full bg-muted p-1", className)}
    >
      {VIEWS.map(({ key, label, Icon }) => (
        <button
          key={key}
          type="button"
          aria-pressed={view === key}
          title={label}
          onClick={() => setView(key)}
          className={cn(
            "inline-flex size-8 items-center justify-center rounded-full transition-colors",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            view === key
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Icon className="size-4" aria-hidden />
          <span className="sr-only">{label}</span>
        </button>
      ))}
    </div>
  );
}

/** Phones: one 40px icon button that opens the three choices. */
export function ViewMenu({ className }: { className?: string }) {
  const [view, setView] = useBrowseView();
  const current = VIEWS.find((v) => v.key === view) ?? VIEWS[0];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Show results as: ${current.label}`}
        className={cn(
          "inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className
        )}
      >
        <current.Icon className="size-5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        {VIEWS.map(({ key, label, Icon }) => (
          <DropdownMenuItem key={key} onSelect={() => setView(key)} className="min-h-10 gap-3">
            <Icon className="size-4" aria-hidden />
            <span className="flex-1">{label}</span>
            {view === key && <Check className="size-4 text-brand" aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
