import { moveStill } from "../nailed-door/aside";

const FADE = "linear-gradient(90deg, transparent 50%, #000 60%)";

/** Moves the page's still, and takes its left part away: our canvas draws that itself and fades out at the hero's foot, where the still would shine through. */
export function ownSide(section: HTMLElement, picture: string, where: Parameters<typeof moveStill>[2]): () => void {
  const undo = moveStill(section, picture, where);
  if (section.getBoundingClientRect().width < 768) return undo;
  // The phone's own picture is a second one, and hidden here.
  const mine = Array.from(section.querySelectorAll<HTMLImageElement>("img[data-hero-backdrop]")).filter((img) => img.src.includes(picture) && img.offsetParent !== null);
  for (const img of mine) img.style.maskImage = FADE;
  return () => {
    for (const img of mine) img.style.maskImage = "";
    undo();
  };
}
