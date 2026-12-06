"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Lock } from "lucide-react";
import { getProfileViewerState } from "@/server/actions/profile";

/**
 * On `/u/<name>/stats` (cached, viewer-agnostic HTML), tells the OWNER that
 * this is the public view and points to their full `/stats`. Resolved
 * client-side so the cached page carries no viewer data.
 */
export function OwnerStatsNote({ username }: { username: string }) {
  const { status } = useSession();
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    if (status !== "authenticated") return;
    let cancelled = false;
    getProfileViewerState(username)
      .then((s) => {
        if (!cancelled) setIsOwner(s.isOwner);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [status, username]);

  if (!isOwner) return null;
  return (
    <p className="flex items-start gap-2 text-sm text-muted-foreground">
      <Lock className="mt-0.5 size-4 flex-shrink-0" />
      <span>
        This is what visitors see: private diary entries are left out.{" "}
        <Link href="/stats" className="font-medium text-foreground underline-offset-4 hover:underline">
          Your full stats
        </Link>{" "}
        count everything.
      </span>
    </p>
  );
}
