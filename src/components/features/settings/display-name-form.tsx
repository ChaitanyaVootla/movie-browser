"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { DISPLAY_NAME_MAX, checkDisplayName, normalizeDisplayName } from "@/lib/display-name";
import { updateDisplayNameAction } from "@/server/actions/account";

interface DisplayNameFormProps {
  /** Stored name; null for accounts created without one. */
  currentName: string | null;
}

/**
 * The name other people see. It starts as the name Google shared at sign-up;
 * a nickname or first name is fine.
 */
export function DisplayNameForm({ currentName }: DisplayNameFormProps) {
  const router = useRouter();
  const { update } = useSession();
  const [saved, setSaved] = useState(currentName ?? "");
  const [value, setValue] = useState(currentName ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const dirty = normalizeDisplayName(value) !== normalizeDisplayName(saved);

  const handleSave = async () => {
    const check = checkDisplayName(value);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await updateDisplayNameAction({ name: check.name });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(result.name);
      setValue(result.name);
      toast.success("Name updated");
      // Re-issue the session cookie so the menu shows the new name, then
      // refresh server-rendered bits of this page. update() needs an argument:
      // without one next-auth only GETs the session and the jwt callback never
      // sees trigger "update". The server reads the name from the DB, not this.
      await update({ refresh: "name" });
      router.refresh();
    } catch {
      setError("Couldn't save your name. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        void handleSave();
      }}
    >
      <Label htmlFor="display-name-input">Display name</Label>
      <div className="flex gap-2">
        <Input
          id="display-name-input"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
          placeholder="What should people call you?"
          maxLength={DISPLAY_NAME_MAX + 10}
          autoComplete="nickname"
          aria-invalid={error !== null}
          aria-describedby="display-name-help"
          className={cn(
            "h-10 flex-1",
            error && "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/30"
          )}
        />
        <Button type="submit" className="h-10" disabled={busy || !dirty}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
        </Button>
      </div>
      <p id="display-name-help" role="status" aria-live="polite" className="text-xs font-medium">
        {error ? (
          <span className="text-destructive">{error}</span>
        ) : (
          <span className="text-muted-foreground">
            Shown on your reviews, comments and profile. A nickname or first name is fine.
          </span>
        )}
      </p>
    </form>
  );
}
