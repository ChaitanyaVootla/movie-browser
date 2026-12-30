/** The painted view behind the door: a canvas of its own under the surface, which leaves the open part of the frame free. */
import { createRng } from "../kit";
import { fadeIn } from "../kit/link";
import { piecemeal } from "../kit/surface/bake";
import { heroContent } from "../kit/surface/measure";
import type { SurfaceScene } from "../kit/surface";
import look from "../kit/surface/surface.module.css";
import { forest } from "./forest";

/** Beyond the frame, css px: the frame shakes. */
const MORE = 6;

export class Outside {
  section: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private home: HTMLElement | null = null;
  private watch: MutationObserver | null = null;
  private stop = () => {};
  private size = "";

  mount(section: HTMLElement): () => void {
    this.section = section;
    this.home = heroContent(section);
    return () => {
      this.stop();
      this.watch?.disconnect();
      this.canvas?.remove();
      this.canvas = this.home = this.section = null;
      this.size = "";
    };
  }

  /** The frame's opening in the hero, css px. `dawn`: down to where it comes out of the still above it (phones), 0 = at once. */
  show(s: SurfaceScene, left: number, top: number, right: number, dawn: number): void {
    const { home } = this;
    if (!home) return;
    const above = Array.from(home.querySelectorAll("canvas")).filter((c) => c !== this.canvas).pop();
    if (!above) return;
    const [w, h] = [right - left + 2 * MORE, s.height - top + MORE];
    const ratio = Math.min(1.5, window.devicePixelRatio || 1);
    const canvas = (this.canvas ??= document.createElement("canvas"));
    canvas.className = look.canvas;
    Object.assign(canvas.style, { left: `${s.corner.x + left - MORE}px`, top: `${s.corner.y + top - MORE}px`, width: `${w}px`, height: `${h}px` });
    canvas.style.maskImage = dawn > 0 ? `linear-gradient(transparent, #000 ${dawn - top + MORE}px)` : "";
    canvas.setAttribute("aria-hidden", "true");
    if (!canvas.isConnected) {
      // Under it; not as the first child, that is the texts' column.
      above.before(canvas);
      fadeIn(canvas);
    }
    // It is there only while the door is. And the door goes down into the page's dark itself: with the mask of the
    // surface the forest would shine through its foot.
    const same = () => {
      canvas.style.visibility = above.style.visibility;
      for (const p of ["-webkit-mask-image", "mask-image"]) if (above.style.getPropertyValue(p)) above.style.removeProperty(p);
    };
    same();
    this.watch?.disconnect();
    this.watch = new MutationObserver(same);
    this.watch.observe(above, { attributes: true, attributeFilter: ["style"] });
    const size = `${Math.round(w)} ${Math.round(h)} ${ratio}`;
    if (size === this.size) return;
    this.size = size;
    this.stop();
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const c = canvas.getContext("2d");
    if (!c) return;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    // The same forest every time.
    this.stop = piecemeal(forest(c, w, h, ratio, createRng(8)), () => undefined);
  }
}
