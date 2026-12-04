"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useMobile } from "@/hooks/use-mobile";
import { useHistoryDismiss } from "@/hooks/use-history-dismiss";
import { deleteAccountAction } from "@/server/actions/account";

const CONFIRM_WORD = "delete";

/**
 * "Delete account": a destructive button that opens a confirmation (Dialog on
 * desktop, Vaul Drawer on mobile) where the user types "delete". On success
 * the browser is signed out and sent home.
 */
export function DeleteAccountSection() {
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-3 rounded-xl border border-destructive/40 p-4">
      <div className="space-y-1">
        <p className="text-sm font-medium">Delete account</p>
        <p className="text-xs font-medium text-muted-foreground">
          Removes your profile, reviews, comments, lists and follows from the site and signs
          you out. Signing in again with the same Google account brings everything back.
          Export your data first if you want a copy.
        </p>
      </div>
      <Button variant="destructive" className="h-10 gap-1.5" onClick={() => setOpen(true)}>
        <Trash2 className="h-4 w-4" /> Delete my account
      </Button>
      <DeleteAccountConfirm open={open} onOpenChange={setOpen} />
    </div>
  );
}

function DeleteAccountConfirm({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const isMobile = useMobile();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useHistoryDismiss(open, () => onOpenChange(false));

  const confirmed = typed.trim().toLowerCase() === CONFIRM_WORD;

  const handleOpenChange = (next: boolean) => {
    if (busy) return;
    if (!next) {
      setTyped("");
      setError(null);
    }
    onOpenChange(next);
  };

  const handleDelete = async () => {
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    try {
      const result = await deleteAccountAction({ confirm: typed });
      if (!result.ok) {
        setError(result.error);
        setBusy(false);
        return;
      }
      toast.success("Your account has been deleted");
      await signOut({ callbackUrl: "/" });
    } catch {
      setError("Couldn't delete your account. Try again.");
      setBusy(false);
    }
  };

  const heading = "Delete your account?";
  const description =
    "Your profile and everything you've posted disappear from the site right away. Sign in again with Google to restore it.";

  const body = (
    <div className="space-y-2 px-4 md:px-0">
      <Label htmlFor="delete-account-confirm">
        Type <span className="font-semibold">{CONFIRM_WORD}</span> to confirm
      </Label>
      <Input
        id="delete-account-confirm"
        value={typed}
        onChange={(e) => {
          setTyped(e.target.value);
          setError(null);
        }}
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        className="h-10"
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void handleDelete();
          }
        }}
      />
      {error && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );

  const actions = (
    <>
      <Button variant="ghost" className="h-10" disabled={busy} onClick={() => handleOpenChange(false)}>
        Cancel
      </Button>
      <Button
        variant="destructive"
        className="h-10 gap-1.5"
        disabled={!confirmed || busy}
        onClick={() => void handleDelete()}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
        Delete account
      </Button>
    </>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange}>
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle className="text-lg font-semibold">{heading}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          {body}
          <DrawerFooter className="flex-row justify-end pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
            {actions}
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">{heading}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {body}
        <DialogFooter>{actions}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
