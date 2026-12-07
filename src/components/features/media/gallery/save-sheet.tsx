"use client";

/** The save options as a Drawer on phones, a Dialog elsewhere. */
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { useHistoryDismiss } from "@/hooks/use-history-dismiss";
import { useMobile } from "@/hooks/use-mobile";
import type { Shot } from "./types";
import type { SaveItem } from "./save-panel";
import { SavePanel } from "./save-panel";

export type SaveTarget = { shot: Shot; index: number } | null;

export function SaveSheet({ target, item, onClose }: { target: SaveTarget; item: SaveItem; onClose: () => void }) {
  const isMobile = useMobile();
  const open = target !== null;
  useHistoryDismiss(open, onClose);
  const heading = "Save image";
  const description = `${item.title}: download, fit as a wallpaper or share.`;

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={(o) => !o && onClose()}>
        <DrawerContent className="max-h-[92dvh]">
          <DrawerHeader className="text-left">
            <DrawerTitle>{heading}</DrawerTitle>
            <DrawerDescription className="sr-only">{description}</DrawerDescription>
          </DrawerHeader>
          <div className="overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
            {target && <SavePanel key={target.shot.path} shot={target.shot} index={target.index} item={item} />}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{heading}</DialogTitle>
          <DialogDescription className="sr-only">{description}</DialogDescription>
        </DialogHeader>
        {target && <SavePanel key={target.shot.path} shot={target.shot} index={target.index} item={item} />}
      </DialogContent>
    </Dialog>
  );
}
