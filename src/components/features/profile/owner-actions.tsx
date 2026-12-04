"use client";

import Link from "next/link";
import { LayoutGrid, ListChecks, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProfileViewer } from "./profile-viewer-context";

/**
 * Owner-only hero actions. "Edit layout" enters dashboard edit mode (handled
 * by ProfileDashboardSwitch); "Settings" goes to /settings, the one settings
 * surface (name, username, look, favorites, privacy, data, delete).
 * Client-resolved (cache-safe). Hidden while editing: the editor has its own
 * toolbar.
 */
export function OwnerActions() {
  const { isOwner, editMode, setEditMode } = useProfileViewer();
  if (!isOwner || editMode) return null;

  const pill =
    "h-10 gap-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/20 backdrop-blur-sm";

  return (
    <>
      <Button asChild size="sm" variant="secondary" className={pill}>
        <Link href="/lists">
          <ListChecks className="h-3.5 w-3.5" /> Lists
        </Link>
      </Button>
      <Button size="sm" className={pill} onClick={() => setEditMode(true)}>
        <LayoutGrid className="h-3.5 w-3.5" /> Edit layout
      </Button>
      <Button asChild size="sm" variant="secondary" className={pill}>
        <Link href="/settings">
          <Settings className="h-3.5 w-3.5" /> Settings
        </Link>
      </Button>
    </>
  );
}
